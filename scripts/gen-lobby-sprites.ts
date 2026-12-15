import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Canvas, FACES, spriteSetFile, type Key, type Model, type RenderedSprite } from './iso-model';
import { tinySign, tinySignWidth } from '../src/web/tiny-font';

/**
 * The lobby's own pieces (docs/review lobby pass): the check-in totem, a smaller logo wall, the
 * revolving door split into a back and a front half (so people walk inside the drum), the door
 * mat, the waiting area turned to face the sofa, an umbrella stand, the parcel pile and the
 * mail-room plate. Same modeller and rules as the other generated sets: 2:1 grid, light from the
 * top-left, one 1 px outline (glass outlined in its frame colour, flat floor pieces in a darker key).
 * Usage: npx tsx scripts/gen-lobby-sprites.ts
 */

const PX = 1 / 16;
const DEG = Math.PI / 180;

/** Like iso-model's render, with a choice of outline ink ('' for none: floor-flat pieces). */
function renderWith(m: Model, ink: Key): RenderedSprite {
  const pad = m.pad ?? 0;
  const width = Math.ceil((m.w + m.h) * 16) + 1 + 2 * pad;
  const height = Math.ceil((m.w + m.h) * 8) + m.zMax + 2 + 2 * pad;
  const ox = Math.round(m.h * 16) + pad;
  const oy = m.zMax + 1 + pad;
  const frames = m.frames.map((draw, i) => {
    const c = new Canvas(width, height, ox, oy);
    draw(c);
    if (ink) c.outline(ink);
    m.overlay?.[i]?.(c);
    return c.rows();
  });
  return { name: m.name, anchor: [ox, oy], frames, note: `${m.note} ${width}x${height}, anchor (${ox}, ${oy}) = north corner of the footprint.`, ...(m.fps ? { fps: m.fps } : {}) };
}

/* ---------------------------------------------------------------- check-in totem */

type ScreenLook = 'idle' | 'active' | 'night' | 'pulse';

/** A slim check-in totem, 1.55 m: weighted foot, steel neck, cream head with a touchscreen facing +y. */
function kiosk(look: ScreenLook): (c: Canvas) => void {
  return (c) => {
    c.box(0.3, 0.3, 0.7, 0.7, 0, 2, FACES.dark);
    c.box(0.43, 0.43, 0.57, 0.57, 2, 15, FACES.steel);
    c.box(0.3, 0.36, 0.7, 0.62, 15, 31, FACES.cream);
    const glass = look === 'active' ? 'D' : 'Q';
    c.sideBand(0.62, 0.34, 0.66, 18, 29, glass);
    if (look === 'active') {
      c.sideBand(0.62, 0.38, 0.62, 26, 27, 'E');
      c.sideBand(0.62, 0.38, 0.52, 22, 23, 'E');
      c.sideBand(0.62, 0.38, 0.58, 19, 20, 'a');
    } else if (look === 'idle') c.sideBand(0.62, 0.4, 0.6, 23, 24, 'R');
    else if (look === 'pulse') c.sideBand(0.62, 0.4, 0.6, 23, 24, 'B');
    else c.sideBand(0.62, 0.48, 0.52, 23, 24, 'Y');
    c.frontBand(0.7, 0.44, 0.54, 20, 23, 'y');
  };
}

/* ---------------------------------------------------------------- logo wall, 3 tiles */

/** A brass ring with a teal heart on the +y face at (cx, y), z centre cz: the abstract mark, no letters. */
function mark(c: Canvas, cx: number, y: number, cz: number): void {
  for (let du = -6; du <= 6; du++) {
    for (let dz = -6; dz <= 6; dz++) {
      const d = Math.hypot(du, dz);
      if (d > 6.2) continue;
      const key = d > 4.9 ? 'z' : d > 3.6 ? 'y' : d > 2.2 ? 'B' : du < 0 && dz > 0 ? 'A' : 'C';
      const [sx, sy] = c.at(cx + du * PX, y, cz + dz);
      c.set(Math.round(sx), Math.round(sy), key);
    }
  }
}

/** Freestanding feature wall 1.7 m: slate plinth with a dark ticker strip, honey slats, walnut cap, the brass mark. */
function logoWall(c: Canvas): void {
  c.box(0.05, 0.35, 2.95, 0.65, 0, 10, FACES.dark);
  c.sideBand(0.65, 0.2, 2.8, 2, 9, 'Q');
  c.box(0.1, 0.4, 2.9, 0.6, 10, 32, FACES.oak);
  for (let x = 0.3; x < 2.85; x += 0.25) c.line(c.at(x, 0.6, 11), c.at(x, 0.6, 31), 'n');
  c.box(0.05, 0.37, 2.95, 0.63, 32, 34, FACES.walnut);
  mark(c, 1.5, 0.6, 22);
}

/* ---------------------------------------------------------------- reception feature wall, 5 tiles */

const FW_TOP = 48;
/** The slate name band under the mark (tile x along the wall, px up it), and the name on it: each line with its top. */
const FW_BAND: readonly [x0: number, x1: number, z0: number, z1: number] = [0.6, 4.4, 9, 30];
const FW_NAME: readonly (readonly [line: string, top: number])[] = [['PIXEL', 28], ['COWORKERS', 18]];

/** A big brass ring with a teal heart (the mark, no letters), `r` px across its radius. */
function bigMark(c: Canvas, cx: number, y: number, cz: number, r: number): void {
  for (let du = -r; du <= r; du++) {
    for (let dz = -r; dz <= r; dz++) {
      const d = Math.hypot(du, dz);
      if (d > r + 0.2) continue;
      const key = d > r - 1.3 ? 'z' : d > r - 3 ? 'y' : d > r - 4.4 ? 'x' : d > r - 6 ? 'B' : du < 0 && dz > 0 ? 'A' : 'C';
      const [sx, sy] = c.at(cx + du * PX, y, cz + dz);
      c.set(Math.round(sx), Math.round(sy), key);
    }
  }
}

/** The word in sign lettering on the +y face at y, from tile x0 along, its top at z. */
function signWord(c: Canvas, word: string, x0: number, y: number, z: number, key: Key): void {
  const [left, top] = c.at(x0, y, z);
  for (const [x, dy] of tinySign(word, 1)) c.set(Math.round(left) + x, Math.round(top) + dy, key);
}

/**
 * The reception feature wall (client request): 5 tiles wide, 2.4 m, nearly the wall's height. A
 * slate plinth, vertical honey timber slats, a walnut cap with a warm accent strip under it, the
 * mark large in the middle and the product's name in sign lettering on a slate band below it.
 */
function featureWall(c: Canvas): void {
  c.box(0.04, 0.3, 4.96, 0.7, 0, 6, FACES.dark);
  c.box(0.1, 0.36, 4.9, 0.64, 6, FW_TOP - 3, FACES.oak);
  for (let x = 0.26; x < 4.86; x += 0.16) c.line(c.at(x, 0.64, 7), c.at(x, 0.64, FW_TOP - 5), Math.round(x / 0.16) % 3 === 0 ? 'p' : 'n');
  c.box(0.04, 0.32, 4.96, 0.68, FW_TOP - 3, FW_TOP, FACES.walnut);
  c.sideBand(0.64, 0.14, 4.86, FW_TOP - 6, FW_TOP - 4, 'y');
  const [x0, x1, z0, z1] = FW_BAND;
  c.sideBand(0.64, x0, x1, z0, z1, 'l');
  bigMark(c, 2.5, 0.64, 37, 6);
}

/** The name, each line in the middle of the wall. */
function signName(c: Canvas, key: Key): void {
  for (const [line, top] of FW_NAME) signWord(c, line, 2.5 - (tinySignWidth(line) * PX) / 2, 0.64, top, key);
}

/** What the wall shows by day: the name in brass. */
function featureWallDay(c: Canvas): void {
  signName(c, 'y');
}

/** The lit parts only, drawn over the night tint: the warm strip under the cap and the name. */
function featureWallGlow(c: Canvas): void {
  c.sideBand(0.64, 0.14, 4.86, FW_TOP - 6, FW_TOP - 4, 'S');
  c.sideBand(0.64, 0.3, 4.7, FW_TOP - 7, FW_TOP - 6, 'Y');
  signName(c, 'x');
}

/* ---------------------------------------------------------------- reception counter, 4 tiles */

/**
 * The front-of-house counter (client request), faces +y; the receptionist sits on the -y side. A
 * walnut front with a slim brass strip and a small brass name plate, a raised cream stone
 * transaction ledge on the visitor side, the lower work surface behind it with the monitor (its
 * back to the lobby), an L return at the +x end, a desk bell on the ledge and a small plant.
 */
function counter(c: Canvas): void {
  c.box(0.08, 0.06, 3.4, 0.5, 0, 15, FACES.cream);
  c.box(1.45, 0.18, 1.55, 0.28, 15, 19, FACES.dark);
  c.box(1.1, 0.2, 1.9, 0.3, 19, 30, FACES.ink);
  c.box(0.05, 0.5, 3.95, 0.96, 0, 21, FACES.walnut);
  c.box(3.4, 0.04, 3.96, 0.96, 0, 21, FACES.walnut);
  c.sideBand(0.96, 0.12, 3.88, 3, 4, 'y');
  c.frontBand(3.96, 0.1, 0.9, 3, 4, 'z');
  c.sideBand(0.96, 1.72, 2.28, 10, 15, 'z');
  c.sideBand(0.96, 1.78, 2.22, 11, 14, 'x');
  c.box(0, 0.66, 4, 1, 21, 23, FACES.cream);
  c.box(3.36, 0, 4, 0.66, 21, 23, FACES.cream);
  c.box(2.86, 0.76, 3.04, 0.9, 23, 25, FACES.mustard);
  c.box(0.14, 0.72, 0.4, 0.94, 23, 27, { top: 'v', left: 'v', right: 'w' });
  c.box(0.1, 0.68, 0.44, 0.98, 27, 31, FACES.leaf);
}

/* ---------------------------------------------------------------- boardroom display, 1 x 3 */

/**
 * The boardroom's display (SITE-13): a large screen, about 2 m across, mounted on a timber wall panel
 * over a low walnut media unit, against the short wall and facing +x down the table. Frame 0 off,
 * frame 1 on with a slide (a title bar and three bullet lines on blue).
 */
function display(on: boolean): (c: Canvas) => void {
  return (c) => {
    c.box(0.02, 0.15, 0.5, 2.85, 0, 11, FACES.walnut);
    c.frontBand(0.5, 0.3, 2.7, 4, 7, 't');
    c.box(0.02, 0.05, 0.12, 2.95, 11, 42, FACES.oak);
    for (let y = 0.2; y < 2.9; y += 0.25) c.line(c.at(0.12, y, 12), c.at(0.12, y, 41), 'p');
    c.frontBand(0.12, 0.25, 2.75, 16, 38, 'l');
    c.frontBand(0.12, 0.3, 2.7, 17, 37, on ? 'F' : 'Q');
    if (!on) return void c.frontBand(0.12, 2.1, 2.5, 32, 36, 'k');
    c.frontBand(0.12, 0.45, 2.55, 32, 35, 'a');
    for (const [z, end] of [[28, 2.2], [24, 1.9], [20, 2.35]] as const) {
      c.frontBand(0.12, 0.5, 0.6, z, z + 2, 'x');
      c.frontBand(0.12, 0.75, end, z, z + 2, 'D');
    }
  };
}

/* ---------------------------------------------------------------- revolving door */

const DRUM_R = 0.6;
const DRUM_TOP = 44;
/** The door's footprint is 2 x 1, its middle on the facade line: the drum stands half in, half out. */
const CX = 1;
const CY = 0.5;
const rim = (a: number): [number, number] => [CX + DRUM_R * Math.cos(a), CY + DRUM_R * Math.sin(a)];
/** Nearer the camera than the drum's centre (x + y grows toward the viewer). */
const nearSide = (a: number): boolean => Math.cos(a) + Math.sin(a) > 0;

function pillars(c: Canvas): void {
  c.box(0, 0.38, 0.32, 0.62, 0, 48, FACES.light);
  c.box(1.68, 0.38, 2, 0.62, 0, 48, FACES.light);
  c.frontBand(2, 0.38, 0.62, 1, 3, 'j');
}

/** The drum's glass between floor and ceiling over a range of angles (back half tinted, front half clear). */
function drumGlass(c: Canvas, near: boolean, tint: Key): void {
  for (let a = 0; a < 360; a += 0.5) {
    const r = a * DEG;
    if (nearSide(r) !== near) continue;
    const [x, y] = rim(r);
    const [bx, by] = c.at(x, y, 1);
    const [tx, ty] = c.at(x, y, DRUM_TOP);
    if (tint) c.line([bx, by], [tx, ty], tint);
    c.set(Math.round(bx), Math.round(by), 'i');
    c.set(Math.round(tx), Math.round(ty), 'i');
  }
  for (const a of near ? [-45, 135] : [135, 315]) {
    const [x, y] = rim(a * DEG);
    c.line(c.at(x, y, 0), c.at(x, y, DRUM_TOP), 'j');
  }
}

/** Four glass wings round the central post, turned by `turn` degrees; only the ones on this side. */
function wings(c: Canvas, turn: number, near: boolean): void {
  for (let k = 0; k < 4; k++) {
    const a = (turn + 45 + k * 90) * DEG;
    if (nearSide(a) !== near) continue;
    const [ex, ey] = [CX + DRUM_R * 0.92 * Math.cos(a), CY + DRUM_R * 0.92 * Math.sin(a)];
    if (!near) c.poly([c.at(CX, CY, 2), c.at(ex, ey, 2), c.at(ex, ey, DRUM_TOP - 2), c.at(CX, CY, DRUM_TOP - 2)], 'T');
    c.line(c.at(ex, ey, 2), c.at(ex, ey, DRUM_TOP - 2), 'i');
    c.line(c.at(CX, CY, 3), c.at(ex, ey, 3), 'i');
    c.line(c.at(CX, CY, DRUM_TOP - 3), c.at(ex, ey, DRUM_TOP - 3), 'i');
  }
}

function doorBack(turn: number): (c: Canvas) => void {
  return (c) => {
    c.groundDisc(CX, CY, DRUM_R, 0, 'h');
    c.groundDisc(CX, CY, DRUM_R - 0.08, 0, 'g');
    pillars(c);
    drumGlass(c, false, 'U');
    wings(c, turn, false);
    c.line(c.at(CX, CY, 0), c.at(CX, CY, DRUM_TOP), 'j');
  };
}

function doorFront(turn: number): (c: Canvas) => void {
  return (c) => {
    drumGlass(c, true, '');
    wings(c, turn, true);
    c.box(-0.04, 0.06, 2.04, 0.94, DRUM_TOP, DRUM_TOP + 6, FACES.steel);
    c.sideBand(0.94, -0.04, 2.04, DRUM_TOP + 2, DRUM_TOP + 3, 'y');
  };
}

/** Glints on the front glass, after the outline so they stay 1 px. */
function doorGlints(c: Canvas): void {
  for (const [a, z] of [[10, 30], [20, 28], [60, 18]] as const) {
    const [x, y] = rim(a * DEG);
    const [sx, sy] = c.at(x, y, z);
    c.set(Math.round(sx), Math.round(sy), 'W');
    c.set(Math.round(sx), Math.round(sy) + 1, 'W');
  }
}

/* ---------------------------------------------------------------- floor pieces */

/** Coir mat inside the door: mustard binding, charcoal ribs. Frame 1 wet, with tracked-in prints. */
function mat(wet: boolean): (c: Canvas) => void {
  return (c) => {
    c.topPatch(0.04, 0.12, 1.96, 0.88, 0, 'z');
    c.topPatch(0.1, 0.2, 1.9, 0.8, 0, wet ? 'l' : 'k');
    for (let x = 0.25; x < 1.9; x += 0.2) c.line(c.at(x, 0.22, 0), c.at(x, 0.78, 0), wet ? 'k' : 'l');
    if (wet) for (const [x, y] of [[0.4, 0.35], [0.75, 0.6], [1.2, 0.4], [1.55, 0.62]] as const) c.topPatch(x, y, x + 0.12, y + 0.1, 0, 'f');
  };
}

/** The lobby rug turned along y (2 x 3), the oatmeal-and-teal weave of iso-rug-2. */
function rugY(c: Canvas): void {
  c.topPatch(0, 0, 2, 3, 0, 'C');
  c.topPatch(0.06, 0.06, 1.94, 2.94, 0, 'B');
  c.topPatch(0.16, 0.16, 1.84, 2.84, 0, 'b');
  for (const x of [0.45, 1.45]) c.topPatch(x, 0.16, x + 0.1, 2.84, 0, 'c');
  for (const y of [0.55, 1.45, 2.35]) c.topPatch(0.16, y, 1.84, y + 0.08, 0, 'B');
}

/* ---------------------------------------------------------------- small furniture */

/** The waiting area's long low honey table turned along y (1 x 3), as long as the sofa it serves: magazines and a mug. */
function coffeeTableY(c: Canvas): void {
  for (const [x, y] of [[0.2, 0.3], [0.7, 0.3], [0.2, 2.6], [0.7, 2.6]] as const) c.box(x, y, x + 0.1, y + 0.1, 0, 9, FACES.walnut);
  c.box(0.15, 0.25, 0.85, 2.75, 9, 12, FACES.oak);
  c.topPatch(0.3, 0.6, 0.7, 1.15, 12, 'a');
  c.topPatch(0.3, 0.6, 0.7, 0.7, 12, 'u');
  c.topPatch(0.32, 1.3, 0.66, 1.7, 12, 'g');
  c.topPatch(0.32, 1.3, 0.66, 1.38, 12, 'E');
  c.box(0.45, 2.1, 0.6, 2.25, 12, 16, FACES.light);
}

/** A steel umbrella stand. Frame 0 empty, 1 two closed umbrellas, 2 the same dripping on a wet day. */
function umbrellaStand(n: number): (c: Canvas) => void {
  return (c) => {
    c.box(0.36, 0.36, 0.64, 0.64, 0, 13, FACES.dark);
    c.topPatch(0.4, 0.4, 0.6, 0.6, 13, 'l');
    if (n === 0) return;
    c.box(0.4, 0.42, 0.5, 0.52, 11, 21, FACES.sky);
    c.box(0.52, 0.48, 0.6, 0.56, 11, 19, { top: 'u', left: 'v', right: 'w' });
    c.line(c.at(0.45, 0.47, 21), c.at(0.45, 0.47, 24), 'q');
    c.line(c.at(0.56, 0.52, 19), c.at(0.56, 0.52, 22), 'q');
  };
}

const puddle = (c: Canvas): void => {
  c.topPatch(0.2, 0.62, 0.5, 0.9, 0, 'U');
  c.topPatch(0.26, 0.68, 0.4, 0.8, 0, 'T');
};

/** Parcels in the mail room: n taped boxes (1..4), the pile grows as helpers are sent out. */
function parcels(n: number): (c: Canvas) => void {
  const card = { top: 'm', left: 'n', right: 'p' } as const;
  const spots = [
    [0.15, 0.4, 0.6, 0.85, 0, 9],
    [0.5, 0.2, 0.88, 0.6, 0, 8],
    [0.22, 0.45, 0.55, 0.78, 9, 15],
    [0.55, 0.25, 0.82, 0.55, 8, 13],
  ] as const;
  return (c) => {
    spots.slice(0, n).forEach(([x0, y0, x1, y1, z0, z1]) => {
      c.box(x0, y0, x1, y1, z0, z1, card);
      c.topPatch((x0 + x1) / 2 - 0.03, y0, (x0 + x1) / 2 + 0.03, y1, z1, 'c');
    });
  };
}

/* ---------------------------------------------------------------- mail-room plate */

/** Long enough for MAIL in sign lettering (20 px, a wide M and two clear columns between letters), and hung above the 1.3 m cut-away walls. */
const PLATE: readonly [y0: number, y1: number, z0: number, z1: number] = [-0.4, 1.05, 36, 47];

/** A blade sign off the mail-room door jamb, on the +x face: cream plate, steel bracket. */
function plate(c: Canvas): void {
  const [y0, y1, z0, z1] = PLATE;
  c.box(0, y0, 0.06, y1, z0, z1, FACES.cream);
  c.box(0, 0.9, 0.06, 1.05, z1, z1 + 2, FACES.steel);
}

/** The word on the plate in sign lettering, each letter stepped up the face like the plate. */
function plateText(word: string): (c: Canvas) => void {
  return (c) => {
    const [left, top] = c.at(0.06, PLATE[1] - 0.1, PLATE[3] - 1);
    for (const [x, y] of tinySign(word, -1)) c.set(Math.round(left) + x, Math.round(top) + y, 'k');
  };
}

/** The same blade off a jamb in a wall along y: the plate runs along x, out from the wall at the low-x end, its face +y. */
function plateX(c: Canvas): void {
  const [x0, x1, z0, z1] = PLATE;
  c.box(x0, 0, x1, 0.06, z0, z1, FACES.cream);
  c.box(x0, 0, x0 + 0.15, 0.06, z1, z1 + 2, FACES.steel);
}

/** The word on the +y face, stepped down the face as the plate runs out along x. */
function plateTextX(word: string): (c: Canvas) => void {
  return (c) => {
    const [left, top] = c.at(PLATE[0] + 0.1, 0.06, PLATE[3] - 1);
    for (const [x, y] of tinySign(word, 1)) c.set(Math.round(left) + x, Math.round(top) + y, 'k');
  };
}

/* ---------------------------------------------------------------- the set */

const TURNS = [0, 30, 60] as const;

const SOLID: readonly Model[] = [
  { name: 'iso-checkin-kiosk', w: 1, h: 1, zMax: 32, frames: [kiosk('idle'), kiosk('active'), kiosk('night'), kiosk('pulse')], note: 'Check-in totem 1.55 m: weighted foot, steel neck, cream head, touchscreen facing +y. Frames: 0 idle, 1 in use, 2 night screensaver, 3 idle pulse (alternate with 0). Footprint 1x1.' },
  { name: 'iso-logo-wall-3', w: 3, h: 1, zMax: 34, frames: [logoWall], note: 'Freestanding feature wall 1.7 m (34 px, the lobby height limit), faces +y: slate plinth with a dark ticker strip, honey slats, walnut cap, an abstract brass-and-teal mark (no letters). Footprint 3x1.' },
  { name: 'iso-logo-wall-5', w: 5, h: 1, zMax: FW_TOP, frames: [featureWall], overlay: [featureWallDay], note: 'Reception feature wall 2.4 m (48 px), faces +y: slate plinth, vertical honey timber slats, walnut cap with a warm accent strip under it, the brass-and-teal mark large in the middle and the name in sign lettering on a slate band (pixel font). Footprint 5x1.' },
  { name: 'iso-reception-counter', w: 4, h: 1, zMax: 30, frames: [counter], note: 'Front-of-house reception counter, faces +y (receptionist on the -y side): walnut front with a slim brass strip and a small brass name plate, a raised cream stone transaction ledge, the lower work surface behind with the monitor (back to the lobby), an L return at the +x end, a desk bell and a small plant. Footprint 4x1.' },
  { name: 'iso-boardroom-display', w: 1, h: 3, zMax: 42, frames: [display(false), display(true)], note: 'Boardroom display along y against the low-x wall, facing +x: a 2 m screen on a timber slat wall panel over a low walnut media unit. Frame 0 off, 1 on with a slide. Footprint 1x3.' },
  { name: 'iso-coffee-table-y', w: 1, h: 3, zMax: 16, frames: [coffeeTableY], note: 'Long low honey coffee table turned along y to serve a three-seat sofa: two magazines and a mug. Footprint 1x3.' },
  { name: 'iso-umbrella-stand', w: 1, h: 1, zMax: 25, frames: [umbrellaStand(0), umbrellaStand(1), umbrellaStand(1)], overlay: [() => undefined, () => undefined, puddle], note: 'Steel umbrella stand by the door. Frame 0 empty, 1 two closed umbrellas, 2 dripping into a puddle (rain). Footprint 1x1.' },
  { name: 'iso-parcels-pile', w: 1, h: 1, zMax: 16, frames: [1, 2, 3, 4].map(parcels), note: 'Taped parcels in the mail room. Frame n holds n + 1 boxes (1..4). Footprint 1x1.' },
  { name: 'iso-sign-mail', w: 1, h: 1, zMax: 50, pad: 8, frames: [plate], overlay: [plateText('MAIL')], note: 'Blade sign off the mail-room door jamb: a cream plate on its +x face reading MAIL in sign lettering (a wide M, two clear columns between letters). Hung 1.8 to 2.35 m up, over head height and above the cut-away walls, so no wall hides its first letter. Footprint 1x1; the plate is 0.06 thick at the low-x edge and runs y -0.4..1.05.' },
  { name: 'iso-sign-mail-x', w: 1, h: 1, zMax: 50, pad: 8, frames: [plateX], overlay: [plateTextX('MAIL')], note: 'The MAIL blade sign for a door in a wall along y: the same cream plate turned to run along x out from the jamb, MAIL on its +y face, the steel bracket at the wall (low-x) end. Footprint 1x1; the plate is 0.06 thick at the low-y edge and runs x -0.4..1.05.' },
];

const GLASS: readonly Model[] = [
  { name: 'iso-revolving-door-back', w: 2, h: 1, zMax: 52, pad: 8, frames: TURNS.map(doorBack), note: 'Revolving door, BACK layer: floor disc, the two side pillars, the far half of the tinted drum and the wings behind the centre post. Draw before people in the door (depth x + y - 0.6), then iso-revolving-door-front after them, same anchor. The footprint is centred on the facade line. Frames turn the wings 0/30/60 deg.' },
  { name: 'iso-revolving-door-front', w: 2, h: 1, zMax: 52, pad: 8, frames: TURNS.map(doorFront), overlay: TURNS.map(() => doorGlints), note: 'Revolving door, FRONT layer: rails and posts of the near half of the drum (panes left clear), the near wings as frames, and the canopy with its brass strip. Same anchor and frames as the back layer.' },
];

/** Lit parts drawn over the night tint (no outline). */
const GLOWS: readonly Model[] = [
  { name: 'iso-logo-wall-5-glow', w: 5, h: 1, zMax: FW_TOP, frames: [featureWallGlow], note: 'Night layer of iso-logo-wall-5: the warm accent strip under the cap and the lit name, drawn over the night tint. Same anchor.' },
];

const FLAT: readonly Model[] = [
  { name: 'iso-door-mat', w: 2, h: 1, zMax: 0, frames: [mat(false), mat(true)], note: 'Coir door mat inside the revolving door, flat. Frame 0 dry, 1 wet with tracked-in prints. Footprint 2x1.' },
  { name: 'iso-rug-lobby-y', w: 2, h: 3, zMax: 0, frames: [rugY], note: 'The lobby rug turned along y, oatmeal with teal stripes and a teal edge (no O outline), flat. Footprint 2x3.' },
];

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sprites = [...SOLID.map((m) => renderWith(m, 'O')), ...GLASS.map((m) => renderWith(m, 'j')), ...FLAT.map((m) => renderWith(m, '')), ...GLOWS.map((m) => renderWith(m, ''))];
writeFileSync(
  join(root, 'src', 'web', 'sprites', 'furni-lobby.ts'),
  spriteSetFile('FURNI_LOBBY', 'Furni: lobby (totem, logo wall, revolving door, mat, waiting area, mail plate)', 'The lobby, mail room and lounge pieces of the lobby detail pass.', 'scripts/gen-lobby-sprites.ts', sprites),
);
process.stdout.write(`wrote furni-lobby.ts (${sprites.length} sprites)\n`);
