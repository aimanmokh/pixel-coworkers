import type { EyeSpot } from './face';
import type { HeadView } from './head-view';
import { crownOf } from './hair/style';
import { CX, glow, rgb, rnd, wrap } from './pixels';
import type { PixelRun } from './hair/draw-hair';
import type { AnimeSkin } from './types';

/** What is worn on the head: glasses, cap, headset, hair clip and a pencil, from any angle. */

/** Frames that stand out on the skin under them. */
const FRAMES: Readonly<Record<AnimeSkin, number>> = { fair: rgb('6d3550'), tan: rgb('4b2540'), brown: rgb('35182c'), deep: rgb('cf9a52') };

/** Whether hair lies over every column of an eye. */
function hidden(near: PixelRun | null, cols: readonly number[]): boolean {
  const covered = (x: number): boolean => {
    for (let i = 0; near !== null && i < near.length; i += 3) if (near[i] === x && near[i + 1] === 11) return true;
    return false;
  };
  return cols.every(covered);
}

/** Whether an eye's outer side of the frame shows. */
const outerShows = (v: HeadView, side: 1 | -1, out: number, wide: boolean): boolean =>
  Math.abs(v.sin) < 0.3 || side * v.sin < 0 || (wide && Math.abs(out - CX) < 5.6);

/**
 * A rim under each lens, a short side and a bridge; the eye itself stays clear. `near` is the hair
 * over the face, null when a mood is drawn over the fringe.
 */
export function glasses(v: HeadView, spots: readonly EyeSpot[], near: PixelRun | null): void {
  const frame = FRAMES[v.look.skin];
  if (v.away) {
    if (Math.abs(v.sin) > 0.34 && v.cos > -0.72) v.facing(11, 11, frame);
    return;
  }
  if (v.profile) {
    for (const [x, y] of [[7, 11], [8, 11], [11, 11], [9, 13], [8, 13]] as const) v.facing(x, y, frame);
    return;
  }
  const busy = v.mood !== null || v.mouth === 'open';
  for (const { cols, side } of spots) {
    if (hidden(near, cols)) continue;
    const last = cols[cols.length - 1]!;
    const out = side < 0 ? cols[0]! - 1 : last + 1;
    const inner = side < 0 ? last : cols[0]!;
    for (const x of cols) if (!busy || x !== inner || cols.length < 2) v.paint(x, 13, frame);
    if (!outerShows(v, side, out, cols.length > 1)) continue;
    v.paint(out, 11, frame);
    v.paint(out, 12, frame);
    if (v.look.glasses === 'square') v.paint(out, 13, frame);
  }
  const [left, right] = spots;
  if (left && right) v.row(11, left.cols[left.cols.length - 1]! + 1, right.cols[0]! - 1, frame);
}

/** Half widths of the cap from its top row (1) down to the band (7). */
const CAP_HALF = [0, 3, 4.7, 5.6, 6, 6.2, 6.3, 6.3] as const;

/** The hair a cap presses flat. */
function flatten(v: HeadView): void {
  for (let y = -4; y < 7; y++) for (let x = -4; x < 18; x++) if (y < 1 || Math.abs(x - CX) > CAP_HALF[y]!) v.paint(x, y, 0);
}

function capPixel(v: HeadView, x: number, y: number, u: number): number {
  const [a, b, m, d] = v.colours.cap;
  const f = wrap(Math.asin(u) - v.angle);
  const seam = Math.abs(wrap(f - 0.8)) < 0.1 || Math.abs(wrap(f + 0.8)) < 0.1;
  if (y === 7 && Math.abs(wrap(f - Math.PI)) < 0.5) return d;
  if (y === 7 || u > 0.6 || (seam && y > 1)) return m;
  if (y === 3 && u > -0.6 && u < -0.1) return glow(a, 0.2);
  return u < -0.35 && y < 6 ? a : b;
}

/** A soft cap over the crown with a short peak in front. */
export function cap(v: HeadView): void {
  flatten(v);
  for (let y = 1; y < 8; y++) {
    for (let x = -3; x < 17; x++) {
      const u = (x - CX) / CAP_HALF[y]!;
      if (Math.abs(u) <= 1) v.paint(x, y, capPixel(v, x, y, u));
    }
  }
  if (v.cos < -0.45) return;
  const [a, , m, d] = v.colours.cap;
  const middle = CX + 5.6 * v.sin;
  const half = 4.6 * Math.abs(v.cos) + 2.4 * Math.abs(v.sin);
  for (let x = -4; x < 19; x++) {
    const out = Math.abs(x - middle);
    if (out <= half) v.paint(x, 8, v.cos > 0.5 || v.cos < 0.2 || x > middle + half - 1.2 ? d : m);
    if (out <= half - 0.8 && v.cos > 0.5) v.paint(x, 7, x < middle - 1 ? glow(a, 0.25) : a);
  }
}

/** The cup over one ear: round from the side, thin from the front. */
function cup(v: HeadView, sideways: number, facing: number): void {
  const [light, dark] = v.colours.headset;
  const x = CX + 5.9 * sideways;
  if (facing > 0.8) {
    const left = rnd(x - 0.5) - 1;
    for (let y = 8; y < 12; y++) {
      for (let i = 0; i < 3; i++) if (i === 1 || y === 9 || y === 10) v.paint(left + i, y, i === 1 && (y === 9 || y === 10) ? light : dark);
    }
    return;
  }
  const cols = Math.abs(facing) < 0.35 ? [rnd(CX + (sideways > 0 ? 6 : -6))] : [rnd(x - 0.5), rnd(x + 0.5)];
  for (let y = 9; y < 12; y++) for (const q of cols) v.paint(q, y, q === cols[0] && y < 11 ? light : dark);
}

/** A band over the crown, a cup on each ear, and a short boom toward the mouth. */
export function headset(v: HeadView): void {
  const [, dark] = v.colours.headset;
  const top = crownOf(v.style);
  const width = (y: number): number => v.style.widths[y] ?? 0;
  const half = Math.max(1.2, Math.abs(v.cos) * width(top));
  v.row(top - 1, rnd(CX - half), rnd(CX + half), dark);
  for (const f of [Math.PI / 2, -Math.PI / 2]) {
    const sideways = Math.sin(f + v.angle);
    const facing = Math.cos(f + v.angle);
    if (facing < -0.2) continue;
    for (let y = top; y < 9; y++) v.paint(rnd(CX + Math.min(6.6, width(y) + 0.4) * sideways), y, dark);
    cup(v, sideways, facing);
  }
  if (v.cos <= -0.1) return;
  for (const [f, y] of [[1.25, 12], [0.95, 13]] as const) {
    if (Math.cos(f + v.angle) > -0.1) v.paint(rnd(CX + 5 * Math.sin(f + v.angle) + 0.8 * v.sin), y, dark);
  }
}

const CLIP_AT = -0.78;
/** A small clip in the fringe. */
export function clip(v: HeadView): void {
  const { clip: colours } = v.colours;
  const facing = Math.cos(CLIP_AT + v.angle);
  if (!colours || facing < 0.12) return;
  const x = rnd(CX + (v.style.widths[6] ?? 0) * 0.97 * Math.sin(CLIP_AT + v.angle) - (facing > 0.5 ? 0.5 : 0));
  v.paint(x, 6, colours[0]);
  v.paint(x, 7, colours[1]);
  if (facing <= 0.5) return;
  v.paint(x + 1, 6, colours[1]);
  v.paint(x + 1, 7, colours[2]);
}

const VELVET = { top: rgb('45435a'), sheen: rgb('35334a'), cloth: rgb('22202e'), shade: rgb('15131d') } as const;
/** A black velvet songkok: straight sides, flat oval top, alike from every side. */
export function songkok(v: HeadView): void {
  for (let y = -4; y < 6; y++) {
    for (let x = -4; x < 18; x++) {
      if (y >= 2 && Math.abs(x - CX) <= 5) continue;
      v.paint(x, y, 0);
      v.behind.px(x, y + v.drop, 0);
    }
  }
  for (let y = 2; y < 7; y++) {
    const from = y === 2 ? 3 : 2;
    const to = 13 - from;
    for (let x = from; x <= to; x++) {
      const side = y === 6 || x >= to - 1;
      v.paint(x, y, y === 2 ? VELVET.top : side ? VELVET.shade : x === from + 2 || x === from + 3 ? VELVET.sheen : VELVET.cloth);
    }
  }
}

const PENCIL = [rgb('5a3a28'), rgb('f5c84c'), rgb('e0a93a'), rgb('ee8f9c')] as const;
/** The planner's pencil tucked over the near ear. */
export function pencil(v: HeadView): void {
  const x = rnd(CX + 6.2 * Math.sin(v.angle - v.dir * 1.35));
  PENCIL.forEach((colour, i) => v.paint(x + (i < 2 ? v.dir : 0), 6 + i, colour));
}
