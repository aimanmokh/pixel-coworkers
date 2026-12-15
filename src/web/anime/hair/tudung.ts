import { INK } from '../palette';
import { wrap } from '../pixels';
import type { HeadView } from '../head-view';
import type { HairPoint, HairStyle } from './style';

/** Soft folds from the crown to the shoulders, with a round highlight. */
function folds(p: HairPoint): number {
  const [a, b, m] = p.colours;
  const { f, off, x, y, u } = p;
  if (off < 1.1 && (y === 7 || y === 8)) return y === 8 ? m : b;
  if (y >= 12 && Math.abs(wrap(f - 0.55 + (y - 12) * 0.2)) < 0.14) return m;
  if (y >= 12 && Math.abs(wrap(f + 0.3 + (y - 12) * 0.12)) < 0.12) return a;
  if (off > 1.2 && Math.abs(wrap(f - 1.9 + (y - 4) * 0.07)) < 0.12 && y > 4) return m;
  if (off > 1.75) {
    const past = Math.abs(wrap(f - Math.PI)) - (0.55 + 0.5 * Math.min(1, Math.max(0, y - 7) / 9));
    if (y >= 8 && past >= 0 && past < 0.2) return m;
    if (y >= 9 && y <= 14 && past >= 0.2 && past < 0.4 && u < 0.2) return a;
  }
  if (u > 0.62 + (y % 3 === 0 ? 0.08 : 0)) return m;
  return (x - 3.6) ** 2 / 3.2 + (y - 5) ** 2 / 5.5 < 1 ? a : b;
}

/** From the side: the scarf round the forehead and under the chin. */
function framing(v: HeadView): void {
  if (!v.profile) return;
  const [, b, m] = v.colours.hair;
  for (let y = 5; y < 17; y++) {
    if (y >= 9 && y <= 13) continue;
    const last = y < 9 ? 12 : y < 16 ? 11 : 10;
    for (let x = 8; x <= last; x++) v.strandFacing(x, y, y === 8 || y === 14 || x >= 12 || y > 15 ? m : b);
  }
  for (let y = 9; y < 14; y++) {
    v.strandFacing(7, y, m);
    v.strandFacing(6, y, b);
  }
}

/** The headscarf. */
export const TUDUNG: HairStyle = {
  sexes: 'f',
  standsFor: ['tudung'],
  scarf: true,
  locks: 12,
  widths: [0, 0, 3.6, 4.9, 5.6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 5.8, 5.5, 5, 3.8, 2],
  edge: ({ off }) => (off < 0.95 ? 8 : 16 + (off < 1.5 ? 1 : 0) + 2.2 * Math.max(0, (off - 2.1) / 1.04)),
  texture: folds,
  loose: { ends: { from: 11, to: 16, reach: 1 } },
  parts: [framing],
};

/** The sliver of face past a covered head, seen from behind at an angle. */
export function cheekPast(v: HeadView): void {
  const { skin, cheek, hair } = v.colours;
  for (let y = 9; y < 13; y++) {
    v.facing(12, y, y < 12 ? skin[0] : skin[1]);
    if (y < 12) v.facing(11, y, skin[1]);
    else v.strandFacing(11, y, hair[2]);
  }
  v.facing(12, 10, INK);
  v.facing(11, 10, INK);
  v.facing(11, 12, cheek);
}
