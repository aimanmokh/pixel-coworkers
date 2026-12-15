import type { HeadView } from './head-view';
import type { Beard } from './hair/style';
import { CX, mix, rnd } from './pixels';

/** Beards and moustaches following the jaw, in the hair's dark colours softened by the skin. */

type Spot = readonly [x: number, y: number];

function beardColours(v: HeadView, kind: Beard): readonly [upper: number, lower: number] {
  const [, , shade, deep] = v.colours.hair;
  const skin = v.colours.skin[1];
  return kind === 'stubble' ? [mix(shade, skin, 0.55), mix(deep, skin, 0.5)] : [mix(shade, skin, 0.12), deep];
}

const JAWS: ReadonlySet<Beard> = new Set<Beard>(['short', 'full', 'stubble']);
const UPPER_LIP: ReadonlySet<Beard> = new Set<Beard>(['moustache', 'full', 'goatee']);
/** It covers the corner of the mouth from the side. */
export const hidesLip = (kind: Beard | null): boolean => kind !== null && UPPER_LIP.has(kind);

function fromSide(v: HeadView, kind: Beard, upper: number, lower: number): void {
  const paint = (spots: readonly Spot[], colour: number): void => spots.forEach(([x, y]) => v.facing(x, y, colour));
  if (JAWS.has(kind)) {
    paint([[7, 12], [8, 13], [7, 13]], upper);
    paint([[8, 14], [9, 14], [10, 14]], lower);
  }
  if (kind === 'full') {
    paint([[8, 12], [9, 13], [11, 14]], upper);
    paint([[9, 15], [10, 15]], lower);
  }
  if (kind === 'goatee') paint([[10, 14], [11, 14]], upper);
  if (UPPER_LIP.has(kind)) paint([[11, 12], [10, 13]], upper);
}

function alongJaw(v: HeadView, kind: Beard, colour: number): void {
  const shift = rnd(1.9 * v.sin);
  const cheek = kind === 'full' ? 2 : 1;
  for (let y = 12; y < 15; y++) {
    const from = (y < 14 ? 3 : 4) + shift;
    const to = (y < 14 ? 10 : 9) + shift;
    for (let x = from; x <= to; x++) {
      const inset = Math.min(x - from, to - x);
      if (y === 14 || inset < (y === 12 ? 1 : cheek)) v.paint(x, y, colour);
    }
  }
}

function fromFront(v: HeadView, kind: Beard, upper: number, lower: number): void {
  const middle = CX + (3.6 + (Math.abs(v.sin) > 0.2 ? 1.5 : 0)) * v.sin;
  const [left, right] = [rnd(middle - 0.5), rnd(middle + 0.5)];
  const shift = rnd(1.9 * v.sin);
  if (JAWS.has(kind)) alongJaw(v, kind, upper);
  if (kind === 'full') v.row(15, 4 + shift, 9 + shift, lower);
  if (kind === 'goatee') {
    v.paint(left - 1, 14, upper);
    v.paint(right + 1, 14, upper);
    v.paint(left, 15, upper);
    v.paint(right, 15, upper);
  }
  if (UPPER_LIP.has(kind)) {
    v.paint(left, 13, upper);
    v.paint(right, 13, upper);
  }
  if (kind !== 'moustache' || Math.abs(v.sin) >= 0.5) return;
  v.paint(left - 1, 13, upper);
  v.paint(right + 1, 13, upper);
}

/** On the skin, before the mouth. */
export function beardOnFace(v: HeadView, kind: Beard): void {
  const [upper, lower] = beardColours(v, kind);
  if (v.profile) fromSide(v, kind, upper, lower);
  else fromFront(v, kind, upper, lower);
}

/** The edge of it past the cheek, seen from behind. */
export function beardPast(v: HeadView, kind: Beard): void {
  if (!JAWS.has(kind) || Math.abs(v.sin) <= 0.34) return;
  const [upper] = beardColours(v, kind);
  const back = v.cos > -0.78 ? 0 : 1;
  for (const [x, y] of [[11, 12], [10, 13], [11, 13]] as const) v.facing(x - back, y, upper);
}
