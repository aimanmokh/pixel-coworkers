import type { EyeSpot } from './face';
import type { HeadView } from './head-view';
import { crownOf } from './hair/style';
import { CX, glow, rgb, rnd } from './pixels';

/** What is worn on the head: beard, glasses, cap, headphones and a pencil, from any angle. */

/** Frames that stand out on the skin under them. */
const FRAMES = { fair: rgb('46558a'), tan: rgb('3a4674'), brown: rgb('dba63f'), deep: rgb('dba63f') } as const;
const BAND = rgb('343848');
const BAND_LIGHT = rgb('5b6178');
const PENCIL = [rgb('5a3a28'), rgb('f5c84c'), rgb('e0a93a'), rgb('ee8f9c')] as const;

/** A colour taken toward black. */
function dim(colour: number, k: number): number {
  const down = (shift: number): number => Math.trunc(((colour >>> shift) & 255) * k) << shift;
  return ((0xff << 24) | down(16) | down(8) | down(0)) >>> 0;
}

/** A short beard along the jaw, in the hair's shade; drawn on the skin, before the mouth. */
export function beard(v: HeadView): void {
  const [, , shade, deep] = v.colours.hair;
  if (v.profile) {
    for (let x = 6; x <= 8; x++) v.facing(x, 12, shade);
    for (let x = 7; x <= 9; x++) v.facing(x, 13, shade);
    for (let x = 8; x <= 10; x++) v.facing(x, 14, shade);
    v.facing(9, 15, deep);
    v.facing(8, 15, deep);
    return;
  }
  const shift = rnd(1.9 * v.sin);
  const [from, to] = [3 + shift, 10 + shift];
  for (const x of [from, to]) v.paint(x, 12, shade);
  for (const x of [from, from + 1, to - 1, to]) v.paint(x, 13, shade);
  v.row(14, from + 1, to - 1, shade);
  v.row(15, from + 3, to - 3, deep);
}

/** Round glasses: the lower rims, the bridge, and the arm back to the ear. */
export function glasses(v: HeadView, spots: readonly EyeSpot[]): void {
  if (v.away) return;
  const frame = FRAMES[v.look.skin];
  if (v.profile) {
    for (const [x, y] of [[9, 13], [10, 13], [8, 12], [8, 11], [7, 11]] as const) v.facing(x, y, frame);
    return;
  }
  for (const { cols, side } of spots) {
    const out = side < 0 ? cols[0]! - 1 : cols[cols.length - 1]! + 1;
    for (const x of cols) v.paint(x, 13, frame);
    if (cols.length > 1) for (const y of [11, 12]) v.paint(out, y, frame);
  }
  const [left, right] = spots;
  if (!left || !right) return;
  v.row(11, left.cols[left.cols.length - 1]! + 1, right.cols[0]! - 1, frame);
}

/** Half widths of the cap from its top row (1) down to the band (6). */
const CAP_HALF = [0, 3.4, 5, 5.8, 6.2, 6.4, 6.4] as const;
const BRIM_SPREAD = 0.85;

function brim(v: HeadView, light: number, dark: number): void {
  if (v.cos < -0.15) return;
  const ends = [-BRIM_SPREAD, 0, BRIM_SPREAD].map((f) => f + v.angle).filter((t) => Math.cos(t) > -0.3).map((t) => CX + (6.4 + 2 * Math.abs(v.sin)) * Math.sin(t));
  const [from, to] = [rnd(Math.min(...ends)), rnd(Math.max(...ends))];
  v.row(6, from, to, light);
  v.row(7, from, to, dark);
}

/** A baseball cap over the hair; the brim points where the head does. */
export function cap(v: HeadView): void {
  const base = v.colours.accent;
  const [light, shade] = [glow(base, 0.3), dim(base, 0.72)];
  for (let y = -3; y < 1; y++) {
    for (let x = -4; x < 18; x++) {
      v.paint(x, y, 0);
      v.behind.px(x, y + v.drop, 0);
    }
  }
  for (let y = 1; y <= 6; y++) {
    const half = Math.max(CAP_HALF[y]!, y > 2 ? v.style.widths[y] ?? 0 : 0);
    for (let x = Math.ceil(CX - half); x <= CX + half; x++) {
      const u = (x - CX) / half;
      v.paint(x, y, y === 6 || u > 0.6 ? shade : u < -0.15 && y > 1 && y < 5 && u > -0.75 ? light : base);
    }
  }
  brim(v, base, shade);
}

/** Cups over the ears and a band across the top. */
export function headphones(v: HeadView): void {
  const rise = 10 - crownOf(v.style);
  for (let k = 0; k <= 24; k++) {
    const a = (Math.PI * k) / 24;
    const out = 6.6 * Math.cos(a);
    if (-out * v.sin < -3) continue;
    v.paint(rnd(CX + out * v.cos - 0.01), rnd(9 - rise * Math.sin(a)), Math.abs(out) < 3.5 ? BAND_LIGHT : BAND);
  }
  const base = v.colours.accent;
  const shade = dim(base, 0.7);
  for (const side of [-1, 1] as const) {
    if (-side * v.sin < -0.35) continue;
    const wide = Math.abs(v.sin) > 0.5 ? 3 : 2;
    const left = rnd(CX + side * 6.4 * v.cos - (wide - 1) / 2);
    for (let y = 8; y < 12; y++) {
      for (let i = 0; i < wide; i++) {
        if (wide === 3 && i !== 1 && (y === 8 || y === 11)) continue;
        v.paint(left + i, y, i === wide - 1 || y === 11 ? shade : base);
      }
    }
  }
}

/** The planner's pencil tucked over the near ear. */
export function pencil(v: HeadView): void {
  const x = rnd(CX + 6.2 * Math.sin(v.angle - v.dir * 1.35));
  PENCIL.forEach((colour, i) => v.paint(x + (i < 2 ? v.dir : 0), 6 + i, colour));
}
