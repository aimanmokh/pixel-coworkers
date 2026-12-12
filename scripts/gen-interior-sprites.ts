import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Canvas, FACES, render, spriteSetFile, type Faces, type Key, type Model, type RenderedSprite } from './iso-model';
import { FURNI_WORK } from '../src/web/sprites/furni-work';
import { FURNI_LOUNGE } from '../src/web/sprites/furni-lounge';

/**
 * Builds the interior furniture the refurnished rooms need (judge phase A2, docs/review/report-interior.md)
 * with the shared modeller (scripts/iso-model.ts): 20 px per metre up, 1 px O outline, three-tone faces
 * lit from the top-left. Pieces that stand against a wall are modelled once in a "view" (a = along the
 * front, b = depth from the wall) and rendered facing +y or +x, so the side-on variants are true
 * mirrors with correct light. iso-desk-back and iso-sofa-side are derived from the hand-drawn kit.
 * Writes src/web/sprites/furni-interior*.ts. Usage: npx tsx scripts/gen-interior-sprites.ts
 */

const OAK = FACES.oak;
const WALNUT = FACES.walnut;
const STEEL = FACES.steel;
const LIGHT = FACES.light;
const DARK = FACES.dark;
const SKY = FACES.sky;
const TEAL = FACES.teal;
const CREAM = FACES.cream;
const GLASS = FACES.glass;
const SLATE: Faces = { top: 'j', left: 'k', right: 'l' };
const CARD: Faces = { top: 'm', left: 'n', right: 'p' };
const TIMBER: Faces = { top: 'n', left: 'p', right: 'q' };
const LEATHER: Faces = { top: 'j', left: 'k', right: 'l' };
const CHROME: Faces = { top: 'g', left: 'h', right: 'i' };
const PX = 1 / 16;

/** One step darker in the same ramp: details on a +x (shaded) face. */
const DARKER: Readonly<Record<string, Key>> = {
  a: 'b', b: 'c', c: 'd', d: 'e', e: 'f', g: 'h', h: 'i', i: 'j', j: 'k', k: 'l', m: 'n', n: 'p', p: 'q', r: 's', s: 't',
  x: 'y', y: 'z', A: 'B', B: 'C', D: 'E', E: 'F', G: 'H', H: 'I', J: 'K', K: 'L', M: 'N', N: 'P', T: 'U', U: 'X',
  // ends of a ramp: seams on the darkest face fall to ink
  C: 'o', F: 'o', I: 'o', L: '0', f: 'o', l: 'O', q: 'o', t: 'O', z: 'q',
};

type Facing = 'y' | 'x';

/** A piece against a wall: a runs along its front, b is depth from the wall; front faces +y or +x. */
class View {
  constructor(readonly c: Canvas, readonly f: Facing) {}
  at(a: number, b: number, z: number): [number, number] {
    return this.f === 'y' ? this.c.at(a, b, z) : this.c.at(b, a, z);
  }
  shade(k: Key, raw = false): Key {
    return this.f === 'y' || raw ? k : (DARKER[k] ?? k);
  }
  box(a0: number, b0: number, a1: number, b1: number, z0: number, z1: number, f: Faces): void {
    if (this.f === 'y') this.c.box(a0, b0, a1, b1, z0, z1, f);
    else this.c.box(b0, a0, b1, a1, z0, z1, f);
  }
  /** A band on the front face at depth b. */
  face(b: number, a0: number, a1: number, z0: number, z1: number, k: Key, raw = false): void {
    if (this.f === 'y') this.c.sideBand(b, a0, a1, z0, z1, this.shade(k, raw));
    else this.c.frontBand(b, a0, a1, z0, z1, this.shade(k, raw));
  }
  hseam(b: number, a0: number, a1: number, z: number, k: Key): void {
    this.face(b, a0, a1, z, z + 1, k);
  }
  vseam(b: number, a: number, z0: number, z1: number, k: Key): void {
    this.face(b, a, a + PX, z0, z1, k);
  }
  top(a0: number, b0: number, a1: number, b1: number, z: number, k: Key): void {
    if (this.f === 'y') this.c.topPatch(a0, b0, a1, b1, z, k);
    else this.c.topPatch(b0, a0, b1, a1, z, k);
  }
}

// ---- helpers -------------------------------------------------------------------------------

/** Draw on a separate layer with its own outline, then lay it over (props on tops get their own O). */
function layer(c: Canvas, draw: (t: Canvas) => void): void {
  const t = new Canvas(c.width, c.height, c.ox, c.oy);
  draw(t);
  t.outline();
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (t.get(x, y) !== '.') c.set(x, y, t.get(x, y));
}

/** Draw only where the canvas is still transparent (thin parts behind/under a body, after the outline). */
function under(c: Canvas, draw: (t: Canvas) => void): void {
  const t = new Canvas(c.width, c.height, c.ox, c.oy);
  draw(t);
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const k = t.get(x, y);
      const base = c.get(x, y);
      if (k !== '.' && (base === '.' || base === '*')) c.set(x, y, k);
    }
}

/** A filled 2:1 ellipse slice of a cylinder at height z. */
function slice(c: Canvas, cx: number, cy: number, r: number, z: number, key: (dx: number) => Key): void {
  const [mx, my] = c.at(cx, cy, z);
  const hw = r * 16 * Math.SQRT2;
  const hh = hw / 2;
  for (let y = Math.floor(-hh); y <= Math.ceil(hh); y++)
    for (let x = Math.floor(-hw); x <= Math.ceil(hw); x++)
      if (((x + 0.5) / hw) ** 2 + ((y + 0.5) / hh) ** 2 <= 1) c.set(Math.floor(mx + x), Math.floor(my + y), key(x + 0.5));
}

function cylinder(c: Canvas, cx: number, cy: number, r: number, z0: number, z1: number, f: Faces): void {
  for (let z = z0; z < z1; z++) slice(c, cx, cy, r, z, (dx) => (dx < 0 ? f.left : f.right));
  slice(c, cx, cy, r, z1, () => f.top);
}

/** A round mark on a +y face: (a - ca) and (z - cz) in screen pixels. */
function faceDisc(v: View, b: number, ca: number, cz: number, r: number, key: Key): void {
  for (let a = ca - r * PX; a <= ca + r * PX; a += PX)
    for (let z = cz - r; z <= cz + r; z++) if (((a + PX / 2 - ca) * 16) ** 2 + (z + 0.5 - cz) ** 2 <= r * r) v.face(b, a, a + PX, z, z + 1, key, true);
}

/** Crop rendered frames to a fixed size (sprites that must match a hand-drawn sibling exactly). */
function crop(s: RenderedSprite, w: number, h: number): RenderedSprite {
  return { ...s, frames: s.frames.map((f) => f.slice(0, h).map((r) => r.slice(0, w))) };
}

/** Deterministic pseudo-random sequence (book heights and colours). */
function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

const faced = (f: Facing, along: number, depth: number): { w: number; h: number } => (f === 'y' ? { w: along, h: depth } : { w: depth, h: along });

// ---- boardroom -----------------------------------------------------------------------------

function boardroomTable(c: Canvas): void {
  for (const x of [1, 3, 5]) {
    c.box(x - 0.2, 0.45, x + 0.2, 1.55, 0, 2, DARK);
    c.box(x - 0.08, 0.55, x + 0.08, 1.45, 2, 12, DARK);
  }
  c.box(0.1, 0.15, 5.9, 1.85, 12, 15, WALNUT);
  for (let i = 0; i < 6; i++) {
    const x = 0.5 + i;
    for (const [side, y] of [[0, 0.3], [1, 1.32]] as const) {
      layer(c, (t) => {
        if ((i + side) % 2 === 0) {
          t.box(x - 0.24, y, x + 0.16, y + 0.3, 15, 16, { top: 'i', left: 'j', right: 'k' });
          t.topPatch(x - 0.2, y + 0.04, x - 0.12, y + 0.26, 16, 'h');
        } else {
          t.box(x - 0.2, y + 0.02, x + 0.1, y + 0.28, 15, 16, CREAM);
          t.topPatch(x - 0.16, y + 0.12, x + 0.06, y + 0.15, 16, 'c');
        }
      });
      const gy = side === 0 ? 0.36 : 1.4;
      if ((i + side) % 2 === 1) layer(c, (t) => t.box(x + 0.2, gy, x + 0.3, gy + 0.1, 15, 18, GLASS));
    }
  }
  layer(c, (t) => {
    cylinder(t, 3, 1, 0.1, 15, 21, GLASS);
    t.sideBand(1.05, 2.94, 3.06, 15, 18, 'X');
  });
}

function execChair(front: boolean): (c: Canvas) => void {
  const cx = 0.42;
  const cy = 0.42;
  const backrest = (c: Canvas): void => {
    const [y0, y1] = front ? [cy - 0.34, cy - 0.24] : [cy + 0.2, cy + 0.3];
    c.box(cx - 0.26, y0, cx + 0.26, y1, 11, 23, LEATHER);
    c.sideBand(y1, cx - 0.26, cx + 0.26, 22, 23, 'j');
    if (front) for (const z of [15, 19]) c.sideBand(y1, cx - 0.2, cx + 0.2, z, z + 1, 'l');
    else c.sideBand(y1, cx - 0.2, cx + 0.2, 12, 13, 'l');
  };
  const arms = (c: Canvas): void => {
    for (const ax of [cx - 0.33, cx + 0.26]) c.box(ax, cy - 0.16, ax + 0.07, cy + 0.2, 11, 15, LEATHER);
  };
  return (c) => {
    c.box(cx - 0.05, cy - 0.05, cx + 0.05, cy + 0.05, 2, 8, CHROME);
    if (front) backrest(c);
    c.box(cx - 0.27, cy - 0.25, cx + 0.27, cy + 0.25, 8, 11, LEATHER);
    c.sideBand(cy + 0.25, cx - 0.27, cx + 0.27, 10, 11, 'j');
    if (front) arms(c);
    else {
      arms(c);
      backrest(c);
    }
  };
}

function starBase(c: Canvas): void {
  under(c, (t) => {
    const [mx, my] = t.at(0.42, 0.42, 2);
    for (let k = 0; k < 5; k++) {
      const th = Math.PI / 2 + (k * 2 * Math.PI) / 5;
      const [ex, ey] = t.at(0.42 + Math.cos(th) * 0.24, 0.42 + Math.sin(th) * 0.24, 1);
      t.line([mx, my + 1], [ex, ey + 1], 'k');
      t.line([mx, my], [ex, ey], 'i');
      t.set(Math.round(ex), Math.round(ey) + 2, 'l');
    }
  });
}

function credenza(c: Canvas): void {
  const v = new View(c, 'y');
  for (const x of [0.2, 2.7]) for (const y of [0.3, 0.78]) c.box(x, y, x + 0.1, y + 0.08, 0, 3, { top: 's', left: 't', right: 't' });
  v.box(0.1, 0.25, 2.9, 0.88, 3, 15, WALNUT);
  v.hseam(0.88, 0.1, 2.9, 3, 't');
  for (const a of [0.8, 1.5, 2.2]) v.vseam(0.88, a, 4, 14, 't');
  for (const a of [0.7, 0.88, 2.1, 2.28]) v.face(0.88, a, a + PX, 8, 11, 'y', true);
  v.face(0.88, 1.1, 1.2 + PX, 11, 12, 'y', true);
  layer(c, (t) => {
    t.box(0.35, 0.35, 1.0, 0.72, 15, 17, FACES.lavender);
    t.box(0.42, 0.4, 0.95, 0.7, 17, 19, CREAM);
    t.box(0.48, 0.44, 0.9, 0.68, 19, 20, FACES.teal);
    cylinder(t, 2.05, 0.56, 0.12, 15, 16, { top: 'c', left: 'c', right: 'd' });
    cylinder(t, 2.05, 0.56, 0.24, 16, 19, { top: 'a', left: 'b', right: 'c' });
    slice(t, 2.05, 0.56, 0.18, 19, () => 'c');
    slice(t, 1.99, 0.52, 0.06, 19, () => 'x');
    slice(t, 2.1, 0.6, 0.06, 19, () => 'K');
    slice(t, 2.08, 0.5, 0.05, 20, () => 'y');
  });
}

// ---- screens and storage (two facings) -----------------------------------------------------

function tvStand(f: Facing, on: boolean): (c: Canvas) => void {
  return (c) => {
    const v = new View(c, f);
    const L = 2;
    for (const a of [0.2, 1.72]) for (const b of [0.2, 0.68]) v.box(a, b, a + 0.08, b + 0.08, 0, 2, { top: 's', left: 't', right: 't' });
    v.box(0.1, 0.15, L - 0.1, 0.8, 2, 10, WALNUT);
    v.face(0.8, 0.7, 1.3, 3, 8, 't');
    v.face(0.8, 0.78, 1.22, 4, 6, 'l', true);
    v.face(0.8, 1.1, 1.14, 5, 6, 'A', true);
    for (const a of [0.7, 1.3]) v.vseam(0.8, a, 3, 9, 't');
    v.face(0.8, 0.5, 0.5 + PX, 5, 7, 'y', true);
    v.face(0.8, 1.5, 1.5 + PX, 5, 7, 'y', true);
    v.box(L / 2 - 0.25, 0.3, L / 2 + 0.25, 0.58, 10, 11, SLATE);
    v.box(L / 2 - 0.05, 0.4, L / 2 + 0.05, 0.46, 11, 14, SLATE);
    v.box(0.12, 0.46, L - 0.12, 0.52, 13, 32, { top: 'k', left: 'l', right: 'l' });
    layer(c, (t) => {
      const w = new View(t, f);
      if (on) screenOn(w, L);
      else screenOff(w, L);
    });
  };
}

function screenOff(v: View, L: number): void {
  v.face(0.52, 0.18, L - 0.18, 14, 31, 'Q', true);
  for (let i = 0; i < 6; i++) v.face(0.52, 0.4 + i * PX, 0.4 + (i + 1) * PX, 24 + i, 26 + i, 'k', true);
  v.face(0.52, 0.32, 0.32 + PX, 26, 28, 'j', true);
}

function screenOn(v: View, L: number): void {
  v.face(0.52, 0.18, L - 0.18, 14, 31, 'E', true);
  v.face(0.52, 0.18, L - 0.18, 25, 31, 'D', true);
  for (let a = 0.18; a < L - 0.18; a += PX) {
    const hill = 19 + Math.round(3 * Math.sin((a - 0.18) * 3.2));
    v.face(0.52, a, a + PX, 14, hill, 'B', true);
    v.face(0.52, a, a + PX, 14, Math.min(hill, 17), 'C', true);
  }
  faceDiscOn(v, 0.52, L * 0.68, 26, 2.5, 'T');
  v.face(0.52, 0.24, 0.24 + PX, 27, 30, 'W', true);
}

/** faceDisc for a View on either facing. */
function faceDiscOn(v: View, b: number, ca: number, cz: number, r: number, key: Key): void {
  faceDisc(v, b, ca, cz, r, key);
}

function lockers(f: Facing): (c: Canvas) => void {
  const n = 4;
  return (c) => {
    const v = new View(c, f);
    v.box(0.04, 0.2, n - 0.04, 0.85, 0, 36, SKY);
    v.face(0.85, 0.04, n - 0.04, 0, 2, 'F');
    for (let i = 1; i < n; i++) v.vseam(0.85, i, 2, 36, 'F');
    for (let i = 0; i < n; i++) {
      for (const z of [26, 28, 30]) v.hseam(0.85, i + 0.3, i + 0.7, z, 'F');
      v.face(0.85, i + 0.8, i + 0.8 + PX, 15, 19, 'h');
      v.face(0.85, i + 0.3, i + 0.7, 21, 23, 'D');
    }
    v.top(0.04, 0.78, n - 0.04, 0.85, 36, 'T');
  };
}

/** Muted spine pairs (lighter, darker) in one hue each; runs of a hue read as a set of volumes. */
const BOOK_RAMPS: readonly (readonly [Key, Key])[] = [
  ['E', 'F'],
  ['H', 'I'],
  ['y', 'z'],
  ['B', 'C'],
  ['b', 'c'],
  ['r', 's'],
  ['K', 'L'],
  ['N', 'P'],
];

function bookcase(f: Facing): (c: Canvas) => void {
  const L = 3;
  const shelves: readonly [number, number][] = [[4, 12], [14, 21], [23, 30], [32, 36]];
  return (c) => {
    const v = new View(c, f);
    const r = rng(7);
    v.box(0.04, 0.2, L - 0.04, 0.88, 0, 38, OAK);
    for (let bay = 0; bay < L; bay++) {
      const a0 = bay + (bay === 0 ? 0.12 : 0.06);
      const a1 = bay + 1 - (bay === L - 1 ? 0.12 : 0.06);
      for (const [z0, z1] of shelves) {
        v.face(0.88, a0, a1, z0, z1, 'q', true);
        let a = a0 + (r() < 0.5 ? PX : 0);
        while (a < a1 - 2 * PX) {
          const [lit, mid] = BOOK_RAMPS[Math.floor(r() * BOOK_RAMPS.length)]!;
          const run = 2 + Math.floor(r() * 4);
          for (let i = 0; i < run && a < a1 - 2 * PX; i++) {
            const ht = z1 - z0 - Math.floor(r() * 3);
            const wd = Math.min(2 * PX, a1 - a);
            v.face(0.88, a, a + wd, z0, z0 + ht, i % 2 ? mid : lit);
            a += wd;
          }
          a += r() < 0.35 ? 2 * PX : 0;
        }
      }
    }
    v.top(0.04, 0.82, L - 0.04, 0.88, 38, 'a');
    layer(c, (t) => {
      const w = new View(t, f);
      w.box(2.2, 0.35, 2.6, 0.7, 38, 42, FACES.mustard);
      w.box(0.4, 0.4, 0.62, 0.62, 38, 41, CREAM);
      w.box(0.36, 0.38, 0.66, 0.66, 41, 44, FACES.leaf);
    });
  };
}

function coolingCabinet(c: Canvas): void {
  const v = new View(c, 'y');
  v.box(0.08, 0.2, 0.92, 0.9, 0, 40, LIGHT);
  v.face(0.9, 0.08, 0.92, 0, 2, 'i');
  v.face(0.9, 0.16, 0.84, 4, 30, 'i');
  for (let z = 6; z < 29; z += 2) v.hseam(0.9, 0.2, 0.8, z, 'j');
  v.hseam(0.9, 0.08, 0.92, 31, 'i');
  v.face(0.9, 0.2, 0.52, 33, 37, 'Q', true);
  v.face(0.9, 0.24, 0.36, 35, 36, 'X', true);
  v.face(0.9, 0.66, 0.66 + 2 * PX, 34, 36, 'A', true);
  for (let x = 0.2; x < 0.85; x += 0.12) c.topPatch(x, 0.3, x + 0.06, 0.8, 40, 'h');
}

function sortingCounter(c: Canvas): void {
  const v = new View(c, 'y');
  v.box(0.06, 0.18, 1.94, 0.86, 0, 17, CREAM);
  v.face(0.86, 0.06, 1.94, 0, 2, 'd');
  for (let i = 0; i < 4; i++) {
    const a = 0.16 + i * 0.44;
    v.face(0.86, a, a + 0.36, 5, 14, 'c');
    v.face(0.86, a + PX, a + 0.36 - PX, 6, 13, 'e');
  }
  v.box(0.02, 0.12, 1.98, 0.92, 17, 19, OAK);
  layer(c, (t) => {
    for (const z of [19, 23]) {
      t.box(0.2, 0.3, 0.8, 0.75, z, z + 2, STEEL);
      t.topPatch(0.26, 0.36, 0.74, 0.7, z + 2, 'a');
      t.topPatch(0.3, 0.4, 0.7, 0.46, z + 2, 'c');
    }
    t.box(0.24, 0.34, 0.3, 0.4, 21, 23, STEEL);
    t.box(0.7, 0.34, 0.76, 0.4, 21, 23, STEEL);
    t.box(1.15, 0.28, 1.8, 0.78, 19, 28, CARD);
    t.topPatch(1.15, 0.48, 1.8, 0.56, 28, 'c');
    t.sideBand(0.78, 1.42, 1.52, 19, 28, 'c');
    t.sideBand(0.78, 1.22, 1.36, 21, 24, 'a');
  });
}

function parcelBoxes(c: Canvas): void {
  c.box(0.12, 0.14, 0.88, 0.86, 0, 7, CARD);
  c.sideBand(0.86, 0.46, 0.54, 0, 7, 'c');
  c.topPatch(0.12, 0.46, 0.88, 0.54, 7, 'c');
  layer(c, (t) => {
    t.box(0.22, 0.24, 0.76, 0.72, 7, 12, CARD);
    t.topPatch(0.46, 0.24, 0.54, 0.72, 12, 'c');
    t.sideBand(0.72, 0.28, 0.42, 8, 10, 'a');
  });
  layer(c, (t) => {
    t.box(0.3, 0.32, 0.6, 0.6, 12, 15, { top: 'b', left: 'c', right: 'd' });
    t.topPatch(0.3, 0.43, 0.6, 0.49, 15, 'x');
  });
}

function recycleBins(c: Canvas): void {
  const bins: readonly [number, Faces, Key][] = [
    [0.1, SKY, 'F'],
    [0.54, STEEL, 'k'],
  ];
  for (const [x, f, slot] of bins) {
    layer(c, (t) => {
      t.box(x, 0.3, x + 0.36, 0.76, 0, 15, f);
      t.box(x - 0.02, 0.28, x + 0.38, 0.78, 15, 16, f);
      t.topPatch(x + 0.08, 0.46, x + 0.28, 0.58, 16, slot === 'F' ? 'F' : 'l');
      t.sideBand(0.76, x + 0.1, x + 0.26, 8, 11, slot === 'F' ? 'D' : 'g');
      t.sideBand(0.76, x, x + 0.36, 0, 1, slot);
    });
  }
}

function archiveRow(c: Canvas): void {
  const v = new View(c, 'y');
  const cuts = [1, 7, 14, 21, 27];
  for (let i = 0; i < 4; i++) {
    v.box(i + 0.04, 0.2, i + 0.96, 0.9, 0, 28, LIGHT);
    v.face(0.9, i + 0.04, i + 0.96, 0, 1, 'j');
    for (let d = 0; d < 4; d++) {
      if (d > 0) v.hseam(0.9, i + 0.08, i + 0.92, cuts[d]!, 'i');
      const zc = Math.round((cuts[d]! + cuts[d + 1]!) / 2);
      v.face(0.9, i + 0.38, i + 0.62, zc + 1, zc + 2, 'a');
      v.face(0.9, i + 0.42, i + 0.58, zc - 1, zc, 'j');
    }
  }
  layer(c, (t) => {
    for (const [x, f] of [[0.15, CARD], [0.6, CREAM], [2.2, CARD], [3.3, CREAM]] as const) {
      t.box(x, 0.3, x + 0.42, 0.8, 28, 34, f);
      t.sideBand(0.8, x + 0.12, x + 0.3, 30, 32, f === CARD ? 'a' : 'd');
    }
  });
}

function checkoutDesk(c: Canvas): void {
  const v = new View(c, 'y');
  v.box(0.06, 0.3, 2.94, 0.88, 0, 17, OAK);
  v.face(0.88, 0.06, 2.94, 0, 2, 'p');
  for (let i = 0; i < 3; i++) {
    const a = 0.16 + i * 0.94;
    v.face(0.88, a, a + 0.8, 4, 14, 'p');
    v.face(0.88, a + PX, a + 0.8 - PX, 5, 13, 'n');
  }
  v.box(0.0, 0.24, 3.0, 0.94, 17, 19, WALNUT);
  v.hseam(0.94, 0.0, 3.0, 17, 't');
  layer(c, (t) => {
    t.box(0.28, 0.4, 0.52, 0.62, 19, 20, SLATE);
    t.box(0.37, 0.48, 0.43, 0.54, 20, 29, { top: 'y', left: 'y', right: 'z' });
    t.box(0.22, 0.36, 0.58, 0.64, 28, 32, FACES.mustard);
    t.sideBand(0.64, 0.22, 0.58, 28, 29, 'S');
  });
  layer(c, (t) => {
    t.box(1.1, 0.4, 1.9, 0.82, 19, 20, { top: 'C', left: 'C', right: 'C' });
    t.topPatch(1.14, 0.44, 1.48, 0.78, 20, 'a');
    t.topPatch(1.52, 0.44, 1.86, 0.78, 20, 'b');
    for (const y of [0.52, 0.6, 0.68]) {
      t.topPatch(1.2, y, 1.42, y + 0.03, 20, 'd');
      t.topPatch(1.58, y, 1.8, y + 0.03, 20, 'd');
    }
  });
  layer(c, (t) => {
    t.box(2.2, 0.45, 2.5, 0.72, 19, 20, SLATE);
    t.box(2.6, 0.5, 2.72, 0.62, 19, 21, SLATE);
    t.box(2.62, 0.52, 2.7, 0.6, 21, 24, WALNUT);
  });
}

function drawingDesk(c: Canvas): void {
  for (const x of [0.15, 1.75]) {
    c.box(x, 0.25, x + 0.1, 0.33, 0, 21, SLATE);
    c.box(x, 0.7, x + 0.1, 0.78, 0, 15, SLATE);
    c.box(x, 0.25, x + 0.1, 0.78, 4, 6, SLATE);
  }
  const [zb, zf] = [24, 16];
  c.poly([c.at(1.9, 0.15, zb), c.at(1.9, 0.88, zf), c.at(1.9, 0.88, zf - 2), c.at(1.9, 0.15, zb - 2)], 'p');
  c.poly([c.at(0.1, 0.88, zf), c.at(1.9, 0.88, zf), c.at(1.9, 0.88, zf - 2), c.at(0.1, 0.88, zf - 2)], 'n');
  c.poly([c.at(0.1, 0.15, zb), c.at(1.9, 0.15, zb), c.at(1.9, 0.88, zf), c.at(0.1, 0.88, zf)], 'a');
  const tilt = (x: number, y: number): [number, number] => c.at(x, y, zb + ((y - 0.15) / 0.73) * (zf - zb));
  c.poly([tilt(0.4, 0.25), tilt(1.4, 0.25), tilt(1.4, 0.75), tilt(0.4, 0.75)], 'g');
  c.line(tilt(0.55, 0.4), tilt(1.2, 0.4), 'i');
  c.line(tilt(0.55, 0.4), tilt(0.8, 0.65), 'i');
  c.line(tilt(1.2, 0.4), tilt(1.0, 0.62), 'E');
  c.poly([tilt(0.15, 0.78), tilt(1.85, 0.78), tilt(1.85, 0.82), tilt(0.15, 0.82)], 'y');
  layer(c, (t) => {
    t.box(0.14, 0.08, 0.22, 0.16, 20, 40, SLATE);
    t.box(0.14, 0.08, 0.62, 0.16, 40, 42, SLATE);
    t.box(0.52, 0.06, 0.74, 0.28, 35, 40, FACES.mustard);
    t.sideBand(0.28, 0.52, 0.74, 35, 36, 'S');
  });
}

function materialShelf(c: Canvas): void {
  const posts = (b: number): void => {
    for (const a of [0.05, 2.87]) c.box(a, b, a + 0.08, b + 0.08, 0, 32, SLATE);
  };
  posts(0.15);
  const decks = [0, 10, 20, 30];
  for (const z of decks) {
    c.box(0.05, 0.15, 2.95, 0.85, z, z + 2, STEEL);
    layer(c, (t) => shelfItems(t, z + 2));
  }
  posts(0.77);
}

function shelfItems(t: Canvas, z: number): void {
  if (z === 2) {
    const rolls: readonly Faces[] = [TEAL, FACES.lavender, FACES.mustard, { top: 'M', left: 'N', right: 'P' }];
    rolls.forEach((f, i) => {
      const x = 0.2 + i * 0.66;
      t.box(x, 0.25, x + 0.5, 0.78, z, z + 5, f);
      t.sideBand(0.78, x + 0.2, x + 0.3, z + 2, z + 3, f.right);
    });
  } else if (z === 12) {
    for (let i = 0; i < 4; i++) {
      const x = 0.2 + i * 0.66;
      t.box(x, 0.25, x + 0.55, 0.75, z, z + 5, CREAM);
      t.sideBand(0.75, x + 0.06, x + 0.49, z + 2, z + 3, (['B', 'H', 'y', 'E'] as const)[i]!);
    }
  } else if (z === 22) {
    const fills: readonly Key[] = ['y', 'B', 'H', 'E', 'N', 'K'];
    fills.forEach((k, i) => {
      const x = 0.2 + i * 0.44;
      t.box(x, 0.35, x + 0.26, 0.61, z, z + 6, GLASS);
      t.sideBand(0.61, x + PX, x + 0.26 - PX, z, z + 3, k);
      t.box(x, 0.35, x + 0.26, 0.61, z + 6, z + 7, SLATE);
    });
  } else {
    t.box(0.3, 0.3, 1.1, 0.7, z, z + 4, CARD);
    t.box(1.9, 0.3, 2.7, 0.75, z, z + 3, TEAL);
  }
}

function logoWall(c: Canvas): void {
  const v = new View(c, 'y');
  v.box(0.08, 0.3, 3.92, 0.7, 0, 3, SLATE);
  v.box(0.14, 0.38, 3.86, 0.62, 3, 44, OAK);
  for (let a = 0.39; a < 3.86; a += 0.25) v.vseam(0.62, a, 3, 44, 'p');
  v.box(0.1, 0.34, 3.9, 0.66, 44, 46, WALNUT);
  faceDisc(v, 0.62, 2, 25, 10, 'O');
  faceDisc(v, 0.62, 2, 25, 9, 'z');
  faceDisc(v, 0.62, 2, 25, 8, 'y');
  faceDisc(v, 0.62, 2, 25, 5, 'n');
  faceDisc(v, 0.62, 2.18, 27, 3, 'B');
  faceDisc(v, 0.62, 2.16, 28, 1, 'A');
}

function pergola(c: Canvas): void {
  const P = 0.16;
  for (const [x, y] of [[0.1, 0.1], [3.74, 0.1], [0.1, 2.74], [3.74, 2.74]] as const) {
    c.box(x - 0.04, y - 0.04, x + P + 0.04, y + P + 0.04, 0, 2, SLATE);
    c.box(x, y, x + P, y + P, 2, 48, TIMBER);
  }
  for (const y of [0.1, 2.74]) c.box(0, y, 4, y + P, 48, 51, TIMBER);
  for (let x = 0.22; x < 3.9; x += 0.4) c.box(x, -0.05, x + 0.12, 3.05, 51, 53, OAK);
}

function bistroTable(c: Canvas): void {
  cylinder(c, 0.5, 0.5, 0.2, 0, 1, SLATE);
  cylinder(c, 0.5, 0.5, 0.05, 1, 13, SLATE);
  cylinder(c, 0.5, 0.5, 0.34, 13, 15, { top: 'h', left: 'i', right: 'j' });
  slice(c, 0.42, 0.42, 0.08, 15, () => 'g');
  layer(c, (t) => {
    t.box(0.42, 0.36, 0.52, 0.46, 15, 18, CREAM);
    t.topPatch(0.43, 0.37, 0.51, 0.45, 18, 'e');
  });
}

function huddleTable(c: Canvas): void {
  c.box(0.25, 0.25, 0.75, 0.75, 0, 2, DARK);
  c.box(0.42, 0.42, 0.58, 0.58, 2, 12, DARK);
  cylinder(c, 0.5, 0.5, 0.44, 12, 15, OAK);
  layer(c, (t) => {
    t.box(0.3, 0.32, 0.6, 0.58, 15, 16, CREAM);
    t.box(0.62, 0.5, 0.74, 0.62, 15, 19, GLASS);
  });
}

function ledge(c: Canvas): void {
  for (const a of [0.35, 1.5, 2.6]) {
    c.box(a, 0.08, a + 0.08, 0.16, 7, 19, SLATE);
    c.box(a, 0.16, a + 0.08, 0.55, 17, 19, SLATE);
    for (let i = 0; i < 5; i++) c.box(a, 0.16 + i * 0.07, a + 0.08, 0.23 + i * 0.07, 9 + i * 1.6, 11 + i * 1.6, SLATE);
  }
  c.box(0.04, 0.06, 2.96, 0.66, 19, 21, OAK);
  c.topPatch(0.04, 0.6, 2.96, 0.66, 21, 'a');
  layer(c, (t) => {
    t.box(2.35, 0.24, 2.55, 0.44, 21, 25, { top: 'c', left: 'c', right: 'd' });
    t.box(2.31, 0.2, 2.59, 0.48, 25, 28, FACES.leaf);
    t.box(0.6, 0.3, 0.72, 0.42, 21, 24, SKY);
  });
}

function studyDesk(c: Canvas): void {
  c.box(0.2, 0.18, 1.8, 0.28, 3, 13, TIMBER);
  c.box(0.1, 0.18, 0.2, 0.86, 0, 13, OAK);
  c.box(1.8, 0.18, 1.9, 0.86, 0, 13, OAK);
  c.box(0.04, 0.12, 1.96, 0.92, 13, 15, OAK);
  c.topPatch(0.04, 0.86, 1.96, 0.92, 15, 'a');
  layer(c, (t) => {
    t.box(0.22, 0.24, 0.52, 0.5, 15, 16, { top: 'y', left: 'z', right: 'z' });
    t.box(0.32, 0.32, 0.42, 0.42, 16, 26, { top: 'y', left: 'y', right: 'z' });
    t.box(0.14, 0.26, 0.7, 0.54, 25, 29, { top: 'K', left: 'L', right: '0' });
    t.sideBand(0.54, 0.14, 0.7, 25, 26, 'S');
  });
  layer(c, (t) => {
    t.box(0.85, 0.36, 1.6, 0.78, 15, 16, { top: 'F', left: 'F', right: 'F' });
    t.topPatch(0.88, 0.39, 1.21, 0.75, 16, 'a');
    t.topPatch(1.24, 0.39, 1.57, 0.75, 16, 'b');
    for (const y of [0.47, 0.55, 0.63]) {
      t.topPatch(0.94, y, 1.15, y + 0.03, 16, 'd');
      t.topPatch(1.3, y, 1.51, y + 0.03, 16, 'd');
    }
  });
}

/** Meeting table (the iso-meeting-table model of gen-scale-sprites.ts), 2x1, sky mugs instead of coral. */
function meetingTable2(c: Canvas): void {
  for (const lx of [0.55, 1.45]) {
    c.box(lx - 0.35, 0.25, lx + 0.35, 0.75, 0, 2, DARK);
    c.box(lx - 0.12, 0.4, lx + 0.12, 0.6, 2, 12, DARK);
  }
  c.box(0.1, 0.1, 1.9, 0.9, 12, 15, OAK);
  for (const [px, py] of [[0.15, 0.48], [1.38, 0.42]] as const) c.box(px, py, px + 0.45, py + 0.35, 15, 16, CREAM);
  for (const [mx, my] of [[1.12, 0.66], [0.35, 0.22]] as const) c.box(mx, my, mx + 0.16, my + 0.16, 15, 19, SKY);
  c.box(0.72, 0.16, 1.27, 0.56, 15, 16, { top: 'i', left: 'j', right: 'k' });
  c.box(0.72, 0.16, 1.27, 0.22, 16, 23, { top: 'j', left: 'D', right: 'k' });
}

function canteenTable2(c: Canvas): void {
  for (const x of [0.25, 1.63]) {
    c.box(x - 0.05, 0.15, x + 0.17, 0.85, 0, 2, SLATE);
    c.box(x, 0.22, x + 0.12, 0.78, 2, 12, SLATE);
  }
  c.box(0.05, 0.1, 1.95, 0.9, 12, 15, OAK);
  c.topPatch(0.05, 0.84, 1.95, 0.9, 15, 'a');
  layer(c, (t) => {
    t.box(0.25, 0.28, 0.9, 0.7, 15, 16, STEEL);
    slice(t, 0.45, 0.48, 0.12, 16, () => 'a');
    slice(t, 0.45, 0.48, 0.06, 16, () => 'y');
    t.topPatch(0.66, 0.36, 0.82, 0.62, 16, 'K');
  });
  layer(c, (t) => {
    t.box(1.25, 0.4, 1.42, 0.57, 15, 23, GLASS);
    t.sideBand(0.57, 1.25 + PX, 1.42 - PX, 15, 19, 'D');
    t.box(1.55, 0.3, 1.65, 0.4, 15, 18, GLASS);
    t.box(1.55, 0.6, 1.65, 0.7, 15, 18, GLASS);
  });
}

function canteenBench2(c: Canvas): void {
  for (const x of [0.25, 1.63]) c.box(x, 0.3, x + 0.12, 0.7, 0, 7, SLATE);
  c.box(0.05, 0.28, 1.95, 0.72, 7, 10, OAK);
  c.topPatch(0.05, 0.66, 1.95, 0.72, 10, 'a');
}

function sofaBack(c: Canvas): void {
  for (const x of [0.12, 2.8]) for (const y of [0.14, 0.82]) c.box(x, y, x + 0.08, y + 0.08, 0, 3, { top: 's', left: 's', right: 't' });
  c.box(0.05, 0.1, 2.95, 0.6, 3, 9, TEAL);
  layer(c, (t) => t.box(0.62, 0.38, 1.02, 0.56, 9, 21, FACES.mustard));
  c.box(0.05, 0.6, 2.95, 0.92, 3, 19, TEAL);
  c.sideBand(0.92, 0.05, 2.95, 3, 4, 'C');
  for (const x of [1, 2]) c.sideBand(0.92, x, x + PX, 5, 17, 'C');
  c.sideBand(0.92, 0.05, 2.95, 17, 18, 'A');
  layer(c, (t) => {
    t.box(0.05, 0.1, 0.33, 0.94, 3, 14, TEAL);
    t.box(2.67, 0.1, 2.95, 0.94, 3, 14, TEAL);
  });
}

// ---- wall art ------------------------------------------------------------------------------

const ART_W = 20;
const ART_H = 15;

/** Abstract art in flat pixels (u right, v down), inside a 1 px O + walnut frame. */
function artFlat(kind: number): Key[][] {
  const g: Key[][] = Array.from({ length: ART_H }, () => new Array<Key>(ART_W).fill('a'));
  for (let v = 0; v < ART_H; v++)
    for (let u = 0; u < ART_W; u++) {
      const edge = u === 0 || v === 0 || u === ART_W - 1 || v === ART_H - 1;
      const frame = u === 1 || v === 1 || u === ART_W - 2 || v === ART_H - 2;
      g[v]![u] = edge ? 'O' : frame ? (u === ART_W - 2 || v === ART_H - 2 ? 's' : 'r') : artPixel(kind, u - 2, v - 2);
    }
  return g;
}

function artPixel(kind: number, u: number, v: number): Key {
  if (kind === 0) {
    const sun = (u - 10) ** 2 + (v - 4) ** 2 <= 9;
    if (sun) return 'y';
    if (v >= 7) return u < 7 ? 'C' : 'B';
    return 'A';
  }
  if (kind === 1) {
    if (v < 4) return 'E';
    if (v < 8) return u % 6 === 5 ? 'c' : 'x';
    return 'e';
  }
  if (u + v < 9) return 'G';
  if ((u - 4) ** 2 + (v - 7) ** 2 <= 6) return 'N';
  return u > 9 ? 'H' : 'b';
}

/** Project a flat picture onto a wall along x (each column 1 px lower every 2 columns). */
function wallArt(mirror: boolean): RenderedSprite {
  const rows = ART_H + Math.floor((ART_W - 1) / 2);
  const frames = [0, 1, 2].map((kind) => {
    const flat = artFlat(kind);
    const out: Key[][] = Array.from({ length: rows }, () => new Array<Key>(ART_W).fill('.'));
    for (let u = 0; u < ART_W; u++) {
      const col = mirror ? ART_W - 1 - u : u;
      const drop = Math.floor(u / 2);
      for (let v = 0; v < ART_H; v++) out[v + drop]![col] = flat[v]![u]!;
    }
    return out.map((r) => r.join(''));
  });
  const ax = 10;
  const u = mirror ? ART_W - 1 - ax : ax;
  const ay = ART_H + Math.floor(u / 2);
  const which = mirror ? 'a side wall running along y (hangs on a -x wall, faces +x)' : 'the back wall along x (faces +y)';
  return {
    name: mirror ? 'iso-wall-art-y' : 'iso-wall-art',
    anchor: [ax, ay],
    frames,
    note: `Abstract framed art for ${which}, ${ART_W}x${ART_H} px flat in a walnut frame. Variants as frames (pick one per spot, not animated): 0 sun over teal hills, 1 colour-field bands, 2 lavender and blush shapes. Anchor = bottom-centre where it touches the wall. Sprite ${ART_W}x${rows}, anchor (${ax}, ${ay}).`,
  };
}

// ---- hand-derived from the kit -------------------------------------------------------------

function spriteRows(set: { sprites: readonly { name: string; frames: readonly (readonly string[])[] }[] }, name: string): readonly (readonly string[])[] {
  const s = set.sprites.find((x) => x.name === name);
  if (!s) throw new Error(`missing ${name}`);
  return s.frames;
}

/** iso-desk with its monitor, mug and papers lifted off: an empty honey top to dress again. */
function bareDesk(): Key[][] {
  const px = spriteRows(FURNI_WORK, 'iso-desk')[0]!.map((r) => [...r]);
  for (let x = 5; x <= 47; x++) {
    const back = x >= 16 ? 9 + Math.floor((x - 16) / 2) : 9 + Math.floor((14 - x) / 2);
    const front = 15 + Math.floor(x / 2);
    for (let y = 0; y < front; y++) {
      const k = px[y]![x]!;
      if (y < back) {
        if (x >= 16) px[y]![x] = '.';
      } else if (y === back) px[y]![x] = x === 15 ? 'm' : 'O';
      else if (k !== 'm' && k !== 'n') px[y]![x] = 'm';
    }
  }
  for (const x of [13, 14]) px[9]![x] = 'O';
  px[8]![15] = 'O';
  return px;
}

function deskBack(): RenderedSprite {
  const frames = [0, 1, 2].map((fi) => {
    const c = new Canvas(64, 56, 16, 25);
    bareDesk().forEach((row, y) => row.forEach((k, x) => c.set(x, y, k)));
    // Only the keyboard is part of the desk: mugs, papers and notes are clutter drawn per desk (iso.ts).
    layer(c, (t) => {
      t.box(1.15, 0.12, 1.8, 0.34, 16, 17, CHROME);
      t.topPatch(1.2, 0.16, 1.75, 0.2, 17, 'h');
    });
    // The monitor sits 4 px lower than the front desk's, so the head of whoever sits behind it shows.
    layer(c, (t) => {
      t.box(1.35, 0.6, 1.85, 0.92, 16, 17, SLATE);
      t.box(1.0, 0.72, 2.3, 0.8, 18, 34, { top: fi === 0 ? 'j' : fi === 1 ? 'E' : 'R', left: 'k', right: 'l' });
      t.sideBand(0.8, 1.06, 2.24, 32, 33, 'j');
      t.sideBand(0.8, 1.4, 1.9, 22, 29, 'l');
      t.box(1.53, 0.8, 1.67, 0.88, 17, 27, SLATE);
    });
    return c.rows();
  });
  return {
    name: 'iso-desk-back',
    anchor: [16, 25],
    frames,
    note: 'iso-desk used back-to-back (same 64x56 size, anchor and honey wood): worker sits on the -y side facing +y, so the monitor stands at the +y edge, set low so the sitter\'s head shows over it, and we see its charcoal back and stand; a keyboard on the -y half (other clutter is drawn per desk). Frames 0 off, 1 idle (blue rim), 2 code (mint rim), like iso-desk. Footprint 3x1. Sprite 64x56, anchor (16, 25) = north corner.',
  };
}

/** iso-sofa turned to face +x: the sprite mirrored (x <-> y), lit faces swapped back, no baked shadow. */
function sofaSide(): RenderedSprite {
  const swap: Readonly<Record<string, Key>> = { B: 'C', C: 'B', s: 't', t: 's', '*': '.' };
  const frames = spriteRows(FURNI_LOUNGE, 'iso-sofa').map((f) => f.map((r) => [...r].reverse().map((k) => swap[k] ?? k).join('')));
  const w = frames[0]![0]!.length;
  return {
    name: 'iso-sofa-side',
    anchor: [w - 16, 21],
    frames,
    note: `iso-sofa turned to face +x (back on the -x side, seats look down-right), same colours and size. Footprint 1x3. Sprite ${w}x${frames[0]!.length}, anchor (${w - 16}, 21) = north corner.`,
  };
}

// ---- models --------------------------------------------------------------------------------

const two = (draw: (on: boolean) => (c: Canvas) => void): readonly ((c: Canvas) => void)[] => [draw(false), draw(true)];

const MODELS: readonly Model[] = [
  { name: 'iso-boardroom-table', w: 6, h: 2, zMax: 24, frames: [boardroomTable], note: 'Boardroom table 6x2, walnut top at 0.75 m (15 px) on three charcoal pedestals; closed laptops, notepads and water glasses for six a side, a carafe in the middle. Footprint 6x2.' },
  { name: 'iso-credenza', w: 3, h: 1, zMax: 21, frames: [credenza], note: 'Walnut credenza 0.75 m (15 px) on short legs, faces +y: four doors with brass pulls, a stack of books and a ceramic bowl on top. Footprint 3x1.' },
  { name: 'iso-tv-stand', ...faced('x', 2, 1), zMax: 33, frames: two((on) => tvStand('x', on)), note: 'Media console 0.5 m (10 px) in walnut with a large TV (top 1.6 m, 32 px), faces +x (stands against a -x wall). Frame 0 off (dark glass, soft glint), 1 on (calm blue-teal landscape). Footprint 1x2.' },
  { name: 'iso-tv-stand-y', ...faced('y', 2, 1), zMax: 33, frames: two((on) => tvStand('y', on)), note: 'iso-tv-stand rotated: faces +y (stands against the back wall). Frame 0 off, 1 on. Footprint 2x1.' },
  { name: 'iso-lockers', ...faced('y', 4, 1), zMax: 37, frames: [lockers('y')], note: 'Bank of four steel lockers 1.8 m (36 px), faces +y, all one sky-blue enamel (front and side one material), outlined, 1 px top highlight, vents, label slots, handles. Footprint 4x1.' },
  { name: 'iso-lockers-side', ...faced('x', 4, 1), zMax: 37, frames: [lockers('x')], note: 'iso-lockers seen side-on: faces +x (stands against a -x wall). Footprint 1x4.' },
  { name: 'iso-cooling-cabinet', w: 1, h: 1, zMax: 41, frames: [coolingCabinet], note: 'Precision cooling unit 2.0 m (40 px), light grey, faces +y: big louvred grille, a small dark display and a cyan status LED, vented top. Footprint 1x1.' },
  { name: 'iso-sorting-counter', w: 2, h: 1, zMax: 29, frames: [sortingCounter], note: 'Mail sorting counter 0.95 m (19 px), cream cabinet with a honey top, faces +y: two stacked letter trays and a taped parcel. Footprint 2x1.' },
  { name: 'iso-parcel-boxes', w: 1, h: 1, zMax: 16, frames: [parcelBoxes], note: 'Three stacked cardboard parcels, about 0.75 m (15 px), tape and labels. Footprint 1x1.' },
  { name: 'iso-bins-recycle', w: 1, h: 1, zMax: 17, frames: [recycleBins], note: 'Two slim bins side by side, 0.8 m (16 px): sky-blue recycling and grey shred, slotted lids. Footprint 1x1.' },
  { name: 'iso-bookcase', ...faced('y', 3, 1), zMax: 45, frames: [bookcase('y')], note: 'Tall honey bookcase 1.9 m (38 px), faces +y: three bays, four shelves of varied muted spines, a box and a small plant on top. Footprint 3x1.' },
  { name: 'iso-bookcase-side', ...faced('x', 3, 1), zMax: 45, frames: [bookcase('x')], note: 'iso-bookcase seen side-on: spines toward +x (stands against a -x wall). Footprint 1x3.' },
  { name: 'iso-chair-exec', w: 1, h: 1, zMax: 24, frames: [execChair(false), execChair(true)], overlay: [starBase, starBase], note: 'Executive chair: tall charcoal leather back (1.1 m, 22 px), padded arms, chrome five-star base. Frame 0 back view (sitter faces -y, backrest on the +y side), frame 1 front view (backrest on the -y side), like iso-chair-meeting. Footprint 1x1. Sprite 32x36, anchor (16, 25) = north corner.' },
  { name: 'iso-archive-row', w: 4, h: 1, zMax: 35, frames: [archiveRow], note: 'Row of four light-grey steel filing units 1.4 m (28 px), faces +y: four drawers each with blank label holders and pulls, archive boxes on top. Footprint 4x1.' },
  { name: 'iso-checkout-desk', w: 3, h: 1, zMax: 33, frames: [checkoutDesk], note: 'Archive check-out counter 0.95 m (19 px), honey panels under a walnut top, faces +y: brass desk lamp, an open ledger (blank ruled pages), a stamp and pad. Footprint 3x1.' },
  { name: 'iso-drawing-desk', w: 2, h: 1, zMax: 43, frames: [drawingDesk], note: 'Drafting desk, faces +y: white board tilted toward the user (front edge 0.8 m, back 1.2 m), a sketch and a parallel rule, slate trestles, a mustard arm lamp. Footprint 2x1.' },
  { name: 'iso-material-shelf', w: 3, h: 1, zMax: 37, frames: [materialShelf], note: 'Open steel shelf 1.6 m (32 px), faces +y: fabric rolls, swatch boxes, jars of samples, a box on top. Footprint 3x1.' },
  { name: 'iso-logo-wall', w: 4, h: 1, zMax: 47, frames: [logoWall], note: 'Freestanding reception feature wall 2.2 m (44 px), faces +y: vertical honey slats on a slate plinth, walnut cap, an abstract round brass-and-teal mark (no letters). Footprint 4x1.' },
  { name: 'iso-pergola', w: 4, h: 3, zMax: 54, frames: [pergola], note: 'Terrace pergola: four timber posts 2.4 m on slate shoes, two beams and thin open roof slats (2.6 m) with wide gaps so people under it still read. Footprint 4x3.' },
  { name: 'iso-bistro-table', w: 1, h: 1, zMax: 19, frames: [bistroTable], note: 'Small round outdoor bistro table 0.75 m (15 px), pale metal top on a slate pedestal, a cup. Footprint 1x1.' },
  { name: 'iso-ledge', w: 3, h: 1, zMax: 29, frames: [ledge], note: 'Window ledge counter 1.05 m (21 px), faces +y: thin honey top on slate wall brackets, a small plant and a cup. Footprint 3x1.' },
  { name: 'iso-study-desk', w: 2, h: 1, zMax: 29, frames: [studyDesk], note: 'Library reading desk 0.75 m, faces +y: honey top on end panels, a green-shaded brass lamp and an open book. Footprint 2x1.' },
  { name: 'iso-meeting-table-2x1', w: 2, h: 1, zMax: 24, frames: [meetingTable2], note: 'Team table 2x1 matching iso-meeting-table: honey top at 0.75 m on two charcoal pedestals, a laptop, papers and two sky mugs; four seats. Footprint 2x1.' },
  { name: 'iso-huddle-table', w: 1, h: 1, zMax: 20, frames: [huddleTable], note: 'Small round huddle table 0.75 m (15 px), honey top on a charcoal pedestal, a notepad and a glass; four chairs round it. Footprint 1x1.' },
  { name: 'iso-canteen-table-2', w: 2, h: 1, zMax: 24, frames: [canteenTable2], note: 'Canteen table 2x1 matching iso-canteen-table: honey top 0.75 m on slate trestles, a food tray, a water jug and glasses. Footprint 2x1.' },
  { name: 'iso-canteen-bench-2', w: 2, h: 1, zMax: 11, frames: [canteenBench2], note: 'Backless canteen bench 2x1 matching iso-canteen-bench: honey seat 0.45 m (9-10 px) on slate legs. Footprint 2x1.' },
  { name: 'iso-sofa-back', w: 3, h: 1, zMax: 20, frames: [sofaBack], note: 'iso-sofa seen from behind (sitters face -y): teal back panel with seams, rolled arms, walnut feet, the mustard cushion peeking over. Footprint 3x1.' },
];

/** Sprites that must match a hand-drawn sibling's frame size exactly. */
const CROP: Readonly<Record<string, readonly [number, number]>> = { 'iso-chair-exec': [32, 36], 'iso-sofa-back': [64, 54] };

function rendered(): { gen: RenderedSprite[]; hand: RenderedSprite[] } {
  const gen = MODELS.map((m) => {
    const r = render(m);
    const size = CROP[m.name];
    const out = size ? crop(r, size[0], size[1]) : r;
    const w = out.frames[0]![0]!.length;
    const h = out.frames[0]!.length;
    return { ...out, note: out.note.replace(/ \d+x\d+, anchor \(\d+, \d+\) = north corner of the footprint\./, '') .replace(/Sprite \d+x\d+, anchor \(\d+, \d+\) = north corner\./, '') + ` Sprite ${w}x${h}, anchor (${out.anchor[0]}, ${out.anchor[1]}) = north corner.` };
  });
  gen.push(wallArt(false), wallArt(true));
  return { gen, hand: [deskBack(), sofaSide()] };
}

const MAX_LINES = 1400;
const linesOf = (s: RenderedSprite): number => s.frames.reduce((n, f) => n + f.length + 2, 8);

function chunks(all: readonly RenderedSprite[]): RenderedSprite[][] {
  const out: RenderedSprite[][] = [[]];
  let n = 0;
  for (const s of all) {
    if (n + linesOf(s) > MAX_LINES && out[out.length - 1]!.length) {
      out.push([]);
      n = 0;
    }
    out[out.length - 1]!.push(s);
    n += linesOf(s);
  }
  return out;
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'src', 'web', 'sprites');
const { gen, hand } = rendered();
const GEN = 'scripts/gen-interior-sprites.ts';
const DOC = 'Interior furniture for the refurnished rooms (judge phase A2), modelled to scale: 20 px per metre up.';
chunks(gen).forEach((part, i) => {
  const suffix = i === 0 ? '' : `-${i + 1}`;
  const constName = i === 0 ? 'FURNI_INTERIOR' : `FURNI_INTERIOR_${i + 1}`;
  writeFileSync(join(dir, `furni-interior${suffix}.ts`), spriteSetFile(constName, `Furni: interior (part ${i + 1})`, DOC, GEN, part));
  process.stdout.write(`furni-interior${suffix}.ts (${constName}): ${part.map((s) => s.name).join(', ')}\n`);
});
writeFileSync(
  join(dir, 'furni-interior-hand.ts'),
  spriteSetFile('FURNI_INTERIOR_HAND', 'Furni: interior, derived from the hand-drawn kit', 'iso-desk and iso-sofa variants derived pixel-for-pixel from the hand-drawn kit (furni-work.ts, furni-lounge.ts).', GEN, hand),
);
process.stdout.write(`furni-interior-hand.ts (FURNI_INTERIOR_HAND): ${hand.map((s) => s.name).join(', ')}\n`);
