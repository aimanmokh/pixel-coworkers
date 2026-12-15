import type { BodyView, Side } from '../body-view';
import { CX, rgb, rnd } from '../pixels';
import { sleeveInk, type Shade, type Worn } from './worn';

/** Arms in an outfit's sleeves: hanging or swinging, typing, from the side, and raised. */

type Pair = readonly [number, number];
const WATCH: Pair = [rgb('22222c'), rgb('dfe6f2')];
/** A row no cuff is on. */
const NO_CUFF = 9;

/** Sleeves pick up the pattern of the cloth, one pixel every third row. */
function patternAt(w: Worn, y: number): number | null {
  if (y % 3 !== 2) return null;
  for (const l of w.layers) if (l.kind === 'motif' && l.sleeves) return w.ink(l.inks.o!)[1];
  return null;
}
const isFar = (b: BodyView, side: Side): boolean => -side * b.sin < -0.2;
const hasWatch = (w: Worn, side: Side): boolean => w.carried.has('watch') && side === 1 && w.top.sleeve.length < 4;

/** Shades of the left and right column of a hanging sleeve. */
function hangingShades(k: number, far: boolean, lit: Shade): readonly [Shade, Shade] {
  if (far) return [k < 2 ? 1 : 2, 2];
  if (k < 2) return [lit, 1];
  return k === 2 ? [1, 1] : [2, 2];
}

export function hangingArm(b: BodyView, w: Worn, side: Side): void {
  const [light, mid] = b.colours.skin;
  const far = isFar(b, side);
  const s = -b.swing * side;
  const last = w.top.sleeve.length - 1;
  const lit: Shade = side < 0 || Math.abs(b.sin) > 0.5 ? 0 : 1;
  const tonesAt = (k: number): Pair => {
    if (k === 3 && hasWatch(w, side)) return WATCH;
    if (k > last) return far && k === 4 ? [mid, mid] : [light, mid];
    const [i, j] = hangingShades(k, far, lit);
    return [(far ? null : patternAt(w, 16 + k)) ?? sleeveInk(w, k, i, last), sleeveInk(w, k, j, last)];
  };
  for (let k = 0; k < 5; k++) {
    const t = k / 4;
    const x = rnd(CX + side * b.shoulder * b.cos + s * 2.2 * b.sin * t - 0.5);
    const y = 16 + k + rnd(s * 0.9 * b.cos * t);
    const [left, right] = tonesAt(k);
    b.upper(x, y, left);
    b.upper(x + 1, y, right);
  }
}

/** The near arm seen straight from the side, over the narrow body. */
export function armInProfile(b: BodyView, w: Worn): void {
  const [light, mid] = b.colours.skin;
  const right = b.sin > 0;
  const rows = w.top.sleeve.length < 4 ? 2 : 4;
  const put = (x: number, y: number, colour: number): void => b.upper(right ? x : 13 - x, y, colour);
  const tonesAt = (k: number): Pair => {
    if (k === 4 && !right && hasWatch(w, 1)) return WATCH;
    if (k >= rows) return [light, mid];
    return [patternAt(w, 16 + k) ?? sleeveInk(w, k, 0, rows - 1), sleeveInk(w, k, 1, rows - 1)];
  };
  for (let k = 0; k < 6; k++) {
    const o = rnd(1.9 * -b.swing * (k / 5));
    const tones = tonesAt(k);
    put(6 + o, 16 + k, tones[right ? 0 : 1]);
    put(7 + o, 16 + k, tones[right ? 1 : 0]);
    if (k > 0 && k < 5) put(8 + o, 16 + k, sleeveInk(w, 1, 2, NO_CUFF));
  }
  put(6, 15, sleeveInk(w, 0, 0, NO_CUFF));
  put(7, 15, sleeveInk(w, 0, 1, NO_CUFF));
}

const REACH_Y = [16, 17, 18, 18, 18] as const;
/** Hands forward on a keyboard, tapping in turn. */
export function typingSleeve(b: BodyView, w: Worn, side: Side): void {
  const [light, mid] = b.colours.skin;
  const far = isFar(b, side) ? 1 : 0;
  const edge = (1 + far) as Shade;
  const tap = (b.tick + (side > 0 ? 1 : 0)) % 2;
  const last = w.top.sleeve.length - 1;
  const tonesAt = (k: number): Pair => {
    if (k === 3 && hasWatch(w, side)) return WATCH;
    return k > last ? [light, mid] : [sleeveInk(w, k, ((k > 1 ? 1 : 0) + far) as Shade, last), sleeveInk(w, k, edge, last)];
  };
  for (let k = 0; k < 5; k++) {
    const t = k / 4;
    const x = rnd(CX + side * b.shoulder * b.cos + t * (3.2 * b.sin - side * 2.2 * b.cos) - 0.5);
    const y = REACH_Y[k]! + rnd(0.9 * b.cos * t) - (k > 2 ? tap : 0);
    const [left, right] = tonesAt(k);
    b.upper(x, y, left);
    b.upper(x + 1, y, right);
    if (k !== 1 && k !== 2) continue;
    b.upper(x, y + 1, sleeveInk(w, k, edge, last));
    b.upper(x + 1, y + 1, sleeveInk(w, k, edge, last));
  }
}

/** Which arm row a row of a raised arm is: the hand at the top, the shoulder at the bottom. */
const raisedRow = (y: number): number => (y > 14 ? 0 : y > 12 ? 1 : y === 12 ? 2 : y > 8 ? 3 : 4);

export function raisedSleeve(b: BodyView, w: Worn, side: Side, wave: number): void {
  const [light, mid] = b.colours.skin;
  const out = (b.cos >= 0 ? side > 0 : side < 0) ? 1 : -1;
  const { length } = w.top.sleeve;
  const tonesAt = (y: number): Pair => {
    const k = raisedRow(y);
    if (y === 10 && hasWatch(w, side)) return WATCH;
    if (k >= length) return [light, mid];
    const last = y === 9 || y === 12 ? length - 1 : NO_CUFF;
    return [patternAt(w, y) ?? sleeveInk(w, k, 0, last), sleeveInk(w, k, 1, last)];
  };
  for (let y = 6; y < 17; y++) {
    const x = (out > 0 ? 13 : -1) + (y < 10 ? wave : 0) - (y > 14 ? out : 0);
    const [left, right] = tonesAt(y);
    b.above(x, y + b.dip, left);
    b.above(x + 1, y + b.dip, right);
  }
}

/** Upper and lower shade of the shoulder a raised arm reaches out from. */
export const shoulderTones = (w: Worn): Pair => [sleeveInk(w, 0, 0, NO_CUFF), sleeveInk(w, 0, 1, NO_CUFF)];
