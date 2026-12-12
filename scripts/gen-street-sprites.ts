import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STREET_PX_PER_M } from '../src/web/scale-spec';
import { Canvas, FACES, render, spriteSetFile, type Faces, type Key, type Model, type Pt } from './iso-model';

/**
 * Builds the street layer (judge item A4) in the outlined furniture style, to one scale sheet:
 * 1 tile = 1 m across, 16 px per metre up (STREET_PX_PER_M), a person 1.75 m = 28 px, the chibi as drawn
 * (src/web/scale-spec.ts).
 * Vehicles drive along +x and are seen from their +y side; the shelter opens to +y (the road);
 * the lamp arm points along +y. Writes src/web/sprites/furni-street.ts (FURNI_STREET).
 * Usage: npx tsx scripts/gen-street-sprites.ts
 */

const BODY_BUS: Faces = { top: 'u', left: 'v', right: 'w' };
const ROOF_GREY: Faces = { top: 'h', left: 'i', right: 'j' };
const POLE: Faces = { top: 'j', left: 'k', right: 'l' };
const TRUNK: Faces = { top: 's', left: 's', right: 't' };

// ---- face helpers -------------------------------------------------------------------------

/** Paint pixels of the +y face plane (at y) where `key(tx, z)` returns a key. */
function sideFill(c: Canvas, y: number, x0: number, x1: number, z0: number, z1: number, key: (tx: number, z: number) => Key | null): void {
  const [ax] = c.at(x0, y, 0);
  const [bx] = c.at(x1, y, 0);
  const top = c.at(x0, y, z1)[1];
  const bot = c.at(x1, y, z0)[1];
  for (let sx = Math.floor(ax); sx <= Math.ceil(bx); sx++) {
    for (let sy = Math.floor(top); sy <= Math.ceil(bot); sy++) {
      const tx = (sx + 0.5 - c.ox) / 16 + y;
      const z = c.oy + (tx + y) * 8 - (sy + 0.5);
      if (tx < x0 || tx > x1 || z < z0 || z > z1) continue;
      const k = key(tx, z);
      if (k) c.set(sx, sy, k);
    }
  }
}

/** A framed window on a +y face: 1 px frame in `frame`, glass, a lighter top row and a 1 px glint. */
function sidePane(c: Canvas, y: number, x0: number, x1: number, z0: number, z1: number, frame: Key = 'o'): void {
  c.sideBand(y, x0 - 0.07, x1 + 0.07, z0 - 1, z1 + 1, frame);
  c.sideBand(y, x0, x1, z0, z1, 'X');
  c.sideBand(y, x0, x1, z1 - 2, z1, 'U');
  const w = x1 - x0;
  const h = z1 - z0;
  c.line(c.at(x0 + w * 0.12, y, z0 + h * 0.25), c.at(x0 + w * 0.12 + Math.min(0.45, w * 0.3), y, z1 - 3), 'T');
}

/** A framed window on a +x face. */
function frontPane(c: Canvas, x: number, y0: number, y1: number, z0: number, z1: number, frame: Key = 'o'): void {
  c.frontBand(x, y0 - 0.07, y1 + 0.07, z0 - 1, z1 + 1, frame);
  c.frontBand(x, y0, y1, z0, z1, 'X');
  c.frontBand(x, y0, y1, z1 - 2, z1, 'U');
  const w = y1 - y0;
  c.line(c.at(x, y1 - w * 0.2, z0 + (z1 - z0) * 0.3), c.at(x, y1 - w * 0.2 - Math.min(0.35, w * 0.25), z1 - 3), 'T');
}

/** A vertical seam on a +y face. */
function seam(c: Canvas, y: number, x: number, z0: number, z1: number, key: Key): void {
  c.line(c.at(x, y, z0), c.at(x, y, z1), key);
}

/**
 * A wheel on the +y side of a vehicle running along x: a true circle in the x-z plane (radius r px
 * up, r/16 m along x), so it projects to a 2:1-leaning ellipse. Its arch is cut into the body first.
 */
function wheel(c: Canvas, x: number, y: number, r: number, clearance: number): void {
  const R = r / STREET_PX_PER_M;
  const d = (tx: number, z: number): number => Math.hypot((tx - x) / R, (z - r) / r);
  sideFill(c, y, x - R * 1.35, x + R * 1.35, clearance, r * 2.4, (tx, z) => (d(tx, z) * r <= r + 2 && z >= clearance ? 'O' : null));
  sideFill(c, y, x - R, x + R, 0, r * 2, (tx, z) => {
    const q = d(tx, z);
    if (q > 1) return null;
    if (r >= 8 && q <= 0.2) return 'j';
    if (q <= 0.5) return 'h';
    return 'k';
  });
}

/** Translucent contact shadow on the ground under a footprint. */
function shadow(c: Canvas, w: number, h: number): void {
  c.topPatch(0.15, 0.15, w, h, 0, '*');
}

// ---- round helpers -----------------------------------------------------------------------

/** A filled 2:1 ellipse slice of a cylinder at height z, centre tile (cx, cy), radius r tiles. */
function slice(c: Canvas, cx: number, cy: number, r: number, z: number, key: (dx: number) => Key): void {
  const [mx, my] = c.at(cx, cy, z);
  const hw = r * 16 * Math.SQRT2;
  const hh = hw / 2;
  for (let y = Math.floor(-hh); y <= Math.ceil(hh); y++) {
    for (let x = Math.floor(-hw); x <= Math.ceil(hw); x++) {
      if (((x + 0.5) / hw) ** 2 + ((y + 0.5) / hh) ** 2 <= 1) c.set(Math.floor(mx + x), Math.floor(my + y), key(x + 0.5));
    }
  }
}

/** An upright cylinder: lit left half, shaded right half, lighter top. */
function cylinder(c: Canvas, cx: number, cy: number, r: number, z0: number, z1: number, f: Faces): void {
  for (let z = z0; z < z1; z++) slice(c, cx, cy, r, z, (dx) => (dx < 0 ? f.left : f.right));
  slice(c, cx, cy, r, z1, () => f.top);
}

interface Leaves {
  readonly hi: Key;
  readonly mid: Key;
  readonly dark: Key;
  readonly deep: Key;
  readonly ring: Key;
}
const GREEN: Leaves = { hi: 'J', mid: 'K', dark: 'L', deep: '0', ring: '0' };
const DEEP_GREEN: Leaves = { hi: 'K', mid: 'L', dark: '0', deep: '0', ring: '0' };
const BLOSSOM: Leaves = { hi: 'M', mid: 'N', dark: 'P', deep: 'L', ring: 'P' };

/** One canopy cluster: a shaded ball, light from the top-left, a deep underside, a ring where it overlaps leaves behind. */
function cluster(c: Canvas, sx: number, sy: number, r: number, k: Leaves): void {
  const L = [-0.55, -0.7, 0.45];
  const n = Math.hypot(L[0]!, L[1]!, L[2]!);
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const nx = (x + 0.5) / r;
      const ny = (y + 0.5) / (r * 0.9);
      const q = nx * nx + ny * ny;
      if (q > 1) continue;
      const px = Math.floor(sx + x);
      const py = Math.floor(sy + y);
      const behind = c.get(px, py);
      if (q > 0.8 && behind !== '.' && behind !== '*') {
        c.set(px, py, k.ring);
        continue;
      }
      const nz = Math.sqrt(1 - q);
      const lit = (nx * L[0]! + ny * L[1]! + nz * L[2]!) / n;
      const key = ny > 0.62 ? k.deep : lit > 0.72 ? k.hi : lit > 0.3 ? k.mid : lit > -0.15 ? k.dark : k.deep;
      c.set(px, py, key);
    }
  }
}

/** A 3 px thick stroke (limbs). */
function limb(c: Canvas, a: Pt, b: Pt, key: Key, width = 1): void {
  for (let dx = -width; dx <= width; dx++) c.line([a[0] + dx, a[1]], [b[0] + dx, b[1]], key);
}

// ---- vehicles ------------------------------------------------------------------------------

/** City bus 12 x 2.5 x 3.2 m: 12 x 2.5 tiles, body 51 px. Doors mid and front; the stripe stops at them. */
function bus(c: Canvas): void {
  const H = 2.5;
  shadow(c, 12, H);
  c.box(0, 0, 12, H, 5, 51, BODY_BUS);
  c.box(3.2, 0.6, 6.4, 1.9, 51, 53, ROOF_GREY);
  c.sideBand(H, 0, 12, 5, 8, 'w');
  for (const [a, b] of [[0.15, 5.3], [6.7, 10.4]] as const) c.sideBand(H, a, b, 16, 19, 'b');
  const panes: [number, number][] = [[0.35, 1.9], [2.05, 3.6], [3.75, 5.2], [6.8, 8.5], [8.65, 10.3]];
  for (const [a, b] of panes) sidePane(c, H, a, b, 26, 43);
  for (const [a, b] of [[5.45, 6.55], [10.6, 11.75]] as const) {
    c.sideBand(H, a - 0.07, b + 0.07, 6, 45, 'o');
    c.sideBand(H, a, (a + b) / 2 - 0.04, 7, 44, 'X');
    c.sideBand(H, (a + b) / 2 + 0.04, b, 7, 44, 'X');
    c.sideBand(H, a, b, 7, 16, 'Q');
    c.line(c.at(a + 0.12, H, 24), c.at(a + 0.32, H, 40), 'T');
  }
  frontPane(c, 12, 0.2, 2.3, 21, 44);
  c.frontBand(12, 0.35, 2.15, 46, 50, 'Q');
  c.frontBand(12, 0, H, 5, 8, 'k');
  c.frontBand(12, 0.2, 0.6, 10, 13, 'S');
  c.frontBand(12, 1.9, 2.3, 10, 13, 'S');
  wheel(c, 2.4, H, 8, 5);
  wheel(c, 9.3, H, 8, 5);
}

/** Courier van 5.5 x 2 x 2.4 m: 5.5 x 2 tiles, 38 px; sloped windscreen, short nose, sliding door. */
function van(c: Canvas): void {
  const H = 2;
  const cream = FACES.cream;
  shadow(c, 5.5, H);
  c.box(0, 0, 4.6, H, 4, 38, cream);
  c.box(4.6, 0, 5.5, H, 4, 18, cream);
  c.poly([c.at(4.6, H, 36.5), c.at(5.25, H, 19), c.at(4.6, H, 19)], cream.left);
  c.poly([c.at(4.6, 0, 36.5), c.at(4.6, H, 36.5), c.at(5.25, H, 19), c.at(5.25, 0, 19)], 'o');
  c.poly([c.at(4.64, 0.12, 35), c.at(4.64, 1.88, 35), c.at(5.2, 1.88, 20.5), c.at(5.2, 0.12, 20.5)], 'U');
  c.line(c.at(4.75, 1.6, 32.5), c.at(4.95, 1.15, 26), 'T');
  c.line(c.at(4.75, 1.3, 32.5), c.at(4.85, 1.1, 30), 'W');
  c.sideBand(H, 0, 5.5, 4, 7, 'c');
  c.sideBand(H, 0.15, 4.5, 13, 16, 'v');
  sidePane(c, H, 3.95, 4.5, 22, 32);
  for (const x of [1.9, 3.3, 3.85]) seam(c, H, x, 7, 36, 'c');
  c.sideBand(H, 3.05, 3.2, 20, 22, 'k');
  c.sideBand(H, 3.6, 3.75, 20, 22, 'k');
  c.frontBand(5.5, 0, H, 4, 7, 'j');
  c.frontBand(5.5, 0.55, 1.45, 9, 13, 'k');
  c.frontBand(5.5, 0.12, 0.45, 10, 13, 'S');
  c.frontBand(5.5, 1.55, 1.88, 10, 13, 'S');
  wheel(c, 1.1, H, 6, 4);
  wheel(c, 4.5, H, 6, 4);
}

/** Taxi 4.5 x 1.8 x 1.5 m: 4.5 x 1.8 tiles, roof at 24 px plus a plain roof light (no text). */
function taxi(c: Canvas): void {
  const H = 1.8;
  const body = FACES.mustard;
  shadow(c, 4.5, H);
  c.box(0, 0, 4.5, H, 3, 13, body);
  c.poly([c.at(0, 0, 13), c.at(1.0, 0.12, 24), c.at(1.0, 1.68, 24), c.at(0.45, 1.68, 13)], body.top);
  c.box(1.0, 0.12, 3.15, 1.68, 13, 24, body);
  c.poly([c.at(3.15, 1.68, 24), c.at(3.8, 1.68, 13), c.at(3.15, 1.68, 13)], body.left);
  c.poly([c.at(0.45, 1.68, 13), c.at(1.0, 1.68, 24), c.at(1.0, 1.68, 13)], body.left);
  c.poly([c.at(3.15, 0.12, 24), c.at(3.15, 1.68, 24), c.at(3.8, 1.68, 13), c.at(3.8, 0.12, 13)], 'o');
  c.poly([c.at(3.19, 0.22, 23), c.at(3.19, 1.58, 23), c.at(3.74, 1.58, 14), c.at(3.74, 0.22, 14)], 'U');
  c.line(c.at(3.3, 1.35, 21), c.at(3.5, 0.95, 17), 'T');
  sidePane(c, 1.68, 1.15, 2.0, 15, 22);
  sidePane(c, 1.68, 2.15, 3.05, 15, 22);
  c.sideBand(H, 0, 4.5, 3, 5, 'z');
  for (const x of [2.08, 3.2]) seam(c, H, x, 5, 12, 'z');
  c.sideBand(H, 1.75, 1.9, 10, 11, 'k');
  c.sideBand(H, 2.85, 3.0, 10, 11, 'k');
  c.box(1.75, 0.6, 2.4, 1.2, 24, 27, FACES.cream);
  c.frontBand(4.5, 0, H, 3, 5, 'j');
  c.frontBand(4.5, 0.55, 1.25, 6, 10, 'k');
  c.frontBand(4.5, 0.12, 0.45, 7, 10, 'S');
  c.frontBand(4.5, 1.35, 1.68, 7, 10, 'S');
  wheel(c, 0.9, H, 5, 3);
  wheel(c, 3.6, H, 5, 3);
}

// ---- street furniture ---------------------------------------------------------------------

/** Bus shelter 3 x 1.5 tiles, roof at 38 px (1.35 persons); back panel on -y, open to +y, poster in the +x end panel. */
function shelter(c: Canvas): void {
  c.topPatch(0.1, 0.1, 3, 1.5, 0, '*');
  for (const x of [0.06, 2.8]) c.box(x, 0.06, x + 0.14, 0.2, 0, 36, POLE);
  c.box(0.2, 0.08, 2.8, 0.16, 2, 34, FACES.glass);
  c.sideBand(0.16, 0.2, 2.8, 32, 34, 'X');
  c.sideBand(0.16, 0.2, 2.8, 2, 4, 'o');
  for (const x of [0.95, 1.9]) seam(c, 0.16, x, 4, 32, 'o');
  for (const x of [0.4, 1.15, 2.1]) c.line(c.at(x, 0.16, 10), c.at(x + 0.35, 0.16, 26), 'T');
  // bench: two slats at knee height (0.45 m) on two legs, a back slat on the panel
  for (const x of [0.6, 2.25]) c.box(x, 0.3, x + 0.12, 0.62, 0, 7, POLE);
  c.box(0.45, 0.22, 2.55, 0.42, 7, 8, FACES.oak);
  c.box(0.45, 0.48, 2.55, 0.68, 7, 8, FACES.oak);
  c.box(0.45, 0.17, 2.55, 0.22, 10, 13, FACES.oak);
  // end panels: glass at -x, poster at +x
  c.box(0.08, 0.2, 0.14, 1.05, 3, 33, FACES.glass);
  c.box(2.86, 0.2, 2.94, 1.05, 3, 33, FACES.glass);
  c.frontBand(0.14, 0.2, 1.05, 3, 5, 'o');
  c.line(c.at(0.14, 0.85, 11), c.at(0.14, 0.55, 27), 'T');
  c.frontBand(2.94, 0.27, 0.98, 6, 31, 'o');
  c.frontBand(2.94, 0.32, 0.93, 7, 30, 'a');
  c.frontBand(2.94, 0.32, 0.93, 7, 14, 'B');
  c.frontBand(2.94, 0.45, 0.8, 17, 26, 'N');
  c.frontBand(2.94, 0.55, 0.7, 20, 24, 'M');
  // front posts and the roof with a lit lip and a shaded underside line
  for (const x of [0.06, 2.8]) c.box(x, 1.3, x + 0.14, 1.44, 0, 36, POLE);
  c.box(0, 0, 3, 1.5, 35, 38, ROOF_GREY);
  c.sideBand(1.5, 0, 3, 35, 36, 'k');
  c.frontBand(3, 0, 1.5, 35, 36, 'l');
  c.line(c.at(0.02, 1.5, 38), c.at(2.98, 1.5, 38), 'g');
  c.line(c.at(3, 0.05, 38), c.at(3, 1.48, 38), 'g');
}

/** Street lamp: base plate, slim pole, arm along +y over the road, a head at about 4.5 persons. Frame 1 lit. */
function lamp(lit: boolean): (c: Canvas) => void {
  return (c) => {
    c.box(0.32, 0.32, 0.68, 0.68, 0, 2, POLE);
    c.box(0.41, 0.41, 0.59, 0.59, 2, 14, POLE);
    c.box(0.44, 0.44, 0.56, 0.56, 14, 128, POLE);
    c.box(0.46, 0.5, 0.54, 1.25, 125, 128, POLE);
    c.box(0.38, 1.0, 0.62, 1.45, 119, 125, { top: 'i', left: 'j', right: 'k' });
    c.sideBand(1.45, 0.4, 0.6, 119, 121, lit ? 'S' : 'h');
    c.frontBand(0.62, 1.02, 1.43, 119, 121, lit ? 'Y' : 'i');
  };
}

/** Litter bin: a charcoal drum with a teal band and a lid, about half a person. */
function bin(c: Canvas): void {
  slice(c, 0.5, 0.5, 0.28, 0, () => '*');
  cylinder(c, 0.5, 0.5, 0.22, 0, 10, { top: 'k', left: 'k', right: 'l' });
  cylinder(c, 0.5, 0.5, 0.225, 6, 8, { top: 'B', left: 'B', right: 'C' });
  cylinder(c, 0.5, 0.5, 0.25, 10, 11, { top: 'i', left: 'j', right: 'k' });
  slice(c, 0.5, 0.5, 0.1, 11, () => 'l');
}

/** Tree pit: a square grate set flush into the paving, a soil ring for the trunk. */
function treePit(c: Canvas): void {
  c.box(0.04, 0.04, 0.96, 0.96, 0, 2, FACES.steel);
  c.topPatch(0.16, 0.16, 0.84, 0.84, 2, 'k');
  for (let x = 0.27; x < 0.8; x += 0.11) c.line(c.at(x, 0.18, 2), c.at(x, 0.82, 2), 'l');
  c.topPatch(0.38, 0.38, 0.62, 0.62, 2, 'q');
  c.topPatch(0.44, 0.44, 0.56, 0.56, 2, 'e');
}

interface Canopy {
  readonly clusters: readonly (readonly [dx: number, h: number, r: number])[];
  readonly leaves: Leaves;
}

const TREE_A: Canopy = { clusters: [[4, 88, 21], [-12, 68, 19], [11, 63, 18]], leaves: GREEN };
const TREE_B: Canopy = { clusters: [[1, 95, 14], [-8, 79, 16], [8, 72, 16], [-3, 58, 15]], leaves: DEEP_GREEN };
const TREE_BLOSSOM: Canopy = { ...TREE_A, leaves: BLOSSOM };

function trunk(c: Canvas, top: number): void {
  c.box(0.38, 0.38, 0.62, 0.62, 0, 3, TRUNK);
  c.box(0.42, 0.42, 0.58, 0.58, 0, top, TRUNK);
}

/** A leafy tree; `sway` shifts the canopy 1 px for the second frame. */
function tree(cn: Canopy, sway: number): (c: Canvas) => void {
  return (c) => {
    trunk(c, 54);
    const [bx, by] = c.at(0.5, 0.5, 0);
    limb(c, c.at(0.5, 0.5, 44), [bx - 9, by - 62], 's');
    limb(c, c.at(0.5, 0.5, 46), [bx + 8, by - 58], 't');
    for (const [dx, h, r] of cn.clusters) cluster(c, bx + dx + sway, by - h, r, cn.leaves);
  };
}

/** Bare winter tree: limbs in the trunk family (outlined), 1 px twigs drawn after the outline. */
const LIMBS: readonly (readonly [number, number, number, number])[] = [
  // from (dx, h) to (dx, h): screen offsets from the trunk foot
  [0, 48, -16, 86],
  [0, 50, 14, 92],
  [0, 52, 0, 98],
  [0, 44, -10, 74],
  [0, 46, 8, 72],
];
const TWIGS: readonly (readonly [number, number, number, number])[] = [
  [-16, 86, -26, 92], [-16, 86, -20, 102], [-16, 86, -9, 96], [-22, 90, -27, 100],
  [14, 92, 25, 97], [14, 92, 20, 104], [14, 92, 7, 102], [21, 95, 26, 88],
  [-2, 98, -8, 108], [-2, 98, 4, 109], [-2, 98, 1, 104], [-9, 76, -19, 78], [8, 72, 19, 76],
];

function bareTree(sway: number): (c: Canvas) => void {
  return (c) => {
    trunk(c, 54);
    const [bx, by] = c.at(0.5, 0.5, 0);
    for (const [ax, ah, tx, th] of LIMBS) limb(c, [bx + ax, by - ah], [bx + tx + sway, by - th], 's');
  };
}

function bareTwigs(sway: number): (c: Canvas) => void {
  return (c) => {
    const [bx, by] = c.at(0.5, 0.5, 0);
    for (const [ax, ah, tx, th] of TWIGS) c.line([bx + ax + sway, by - ah], [bx + tx + sway, by - th], 't');
  };
}

// ---- models -------------------------------------------------------------------------------

const TREE_PAD = 24;
const treeModel = (name: string, note: string, cn: Canopy): Model => ({
  name,
  w: 1,
  h: 1,
  zMax: 106,
  pad: TREE_PAD,
  fps: 1,
  frames: [tree(cn, 0), tree(cn, 1)],
  note: `${note} About 3.8 persons (107 px) from the tile centre; 4 px outlined trunk, a canopy of clusters with a deep underside. Plant it in grass or an iso-tree-pit. Frames 0/1 = gentle sway (canopy 1 px). Footprint 1x1, canopy overhangs by up to ${TREE_PAD} px (pad).`,
});

const MODELS: readonly Model[] = [
  { name: 'iso-bus', w: 12, h: 2.5, zMax: 54, frames: [bus], note: 'City bus 12 x 2.5 x 3.2 m: footprint 12 x 2.5 tiles along x, body 51 px (1.8 persons), terracotta with a cream stripe that stops at the doors, framed windows, a dark destination display (no text), roof unit, 2:1 wheels in shaded arches. Drives along +x, seen from its +y side.' },
  { name: 'iso-van', w: 5.5, h: 2, zMax: 38, frames: [van], note: 'Courier van 5.5 x 2 x 2.4 m: footprint 5.5 x 2 tiles, 38 px (1.35 persons), cream with a plain stripe (no logo), sloped windscreen, sliding-door seams. Drives along +x.' },
  { name: 'iso-taxi', w: 4.5, h: 1.8, zMax: 27, frames: [taxi], note: 'Mustard taxi 4.5 x 1.8 x 1.5 m: footprint 4.5 x 1.8 tiles, roof at 24 px (0.85 persons) plus a plain roof light (no text). Drives along +x.' },
  { name: 'iso-bus-stop', w: 3, h: 1.5, zMax: 38, frames: [shelter], note: 'Bus shelter 3 x 1.5 tiles, roof at 38 px (1.35 persons): grey roof with a lit lip, glass back panel on the -y side, slatted bench at knee height, an abstract poster in the +x end panel. Open side faces +y (the road).' },
  { name: 'iso-streetlamp', w: 1, h: 1, zMax: 122, frames: [lamp(false), lamp(true)], note: 'Street lamp, footprint 1x1: base plate, 2 px outlined pole, arm along +y (over the road), head at about 4.5 persons (126 px). Frame 0 day (unlit), frame 1 night (lens lit); same geometry.' },
  { name: 'iso-bin-street', w: 1, h: 1, zMax: 13, frames: [bin], note: 'Street litter bin, footprint 1x1: charcoal drum with a teal band and a lid, about half a person (14 px).' },
  treeModel('iso-tree', 'Street tree, round leafy canopy of three clusters.', TREE_A),
  treeModel('iso-tree-b', 'Street tree variant: taller columnar canopy in deeper greens.', TREE_B),
  treeModel('iso-tree-blossom', 'Spring variant of iso-tree: blush blossom canopy.', TREE_BLOSSOM),
  {
    name: 'iso-tree-bare',
    w: 1,
    h: 1,
    zMax: 106,
    pad: TREE_PAD,
    fps: 1,
    frames: [bareTree(0), bareTree(1)],
    overlay: [bareTwigs(0), bareTwigs(1)],
    note: `Winter variant of iso-tree: bare walnut limbs and twigs (trunk colours only), same size and sway frames. Footprint 1x1, pad ${TREE_PAD}.`,
  },
  { name: 'iso-tree-pit', w: 1, h: 1, zMax: 2, frames: [treePit], note: 'Tree pit: a flat square grate set into the paving (2 px), soil at the centre for a street tree. Footprint 1x1; draw it under an iso-tree on the same tile.' },
];

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = spriteSetFile(
  'FURNI_STREET',
  'Street, to one scale: vehicles, shelter, lamp, bin, trees',
  'The street layer at one scale (src/web/scale-spec.ts: 1 tile = 1 m, 16 px per metre, a person 28 px), in the outlined furniture style.',
  'scripts/gen-street-sprites.ts',
  MODELS.map(render),
);
writeFileSync(join(root, 'src', 'web', 'sprites', 'furni-street.ts'), file);
process.stdout.write(`wrote ${MODELS.length} street sprites\n`);
