import type { BodyView } from '../body-view';
import { CHEST } from '../clothes';
import { CX } from '../pixels';
import { clothAt, facingAt, paintMarks, spanOf, type Span } from './round';
import type { Shade, Worn } from './worn';

/** The top of an outfit on the body. */

const within = (y: number, from: number, to: number): boolean => y >= from && y <= to;
const reaching = (row: Span, x: number): Span => ({ ...row, from: Math.min(row.from, x), to: Math.max(row.to, x) });

/** The row as the body is, and as painted: straight from the side, the chest and back fill out a little. */
function rowOf(b: BodyView, w: Worn, y: number, flat: boolean): readonly [own: Span, shown: Span] {
  const man = b.look.sex === 'm';
  const { front, side } = CHEST[b.look.sex];
  const extra = w.top.cut?.[y - 15] ?? 0;
  const half = Math.sqrt(((front[y - 15]! + extra) * b.cos) ** 2 + ((side[y - 15]! + extra) * b.sin) ** 2);
  const span = spanOf(CX, half, b.sin);
  const narrow = man && y === 15 && Math.abs(b.cos) <= 0.7 ? 1 : 0;
  const own: Span = { half, from: span.from + narrow, to: span.to - narrow };
  if (!flat) return [own, own];
  const [chest, spine] = b.sin > 0 ? [9, 4] : [4, 9];
  const fuller = within(y, 16, man ? 18 : 17) ? reaching(own, chest) : own;
  const backed = man ? within(y, 16, 20) : y === 16 || y === 20 || y === 21;
  return [own, backed ? reaching(fuller, spine) : fuller];
}

/** Light from the upper left, dark at the hem and the right edge. */
function shadeAt(b: BodyView, w: Worn, x: number, y: number, own: Span, long: boolean): Shade {
  if (x < own.from || x > own.to) return y < 21 || long ? 1 : 2;
  if (b.look.sex === 'f' && (y === 18 || y === 19) && (x === own.from || x === own.to) && !w.top.straight) return 2;
  if (x === own.from && y > 17 && Math.abs(b.cos) > 0.7) return 2;
  if ((y === 21 && !long) || x === own.to) return 2;
  return y <= 16 && x <= own.from + 2 ? 0 : 1;
}

export function outfitTorso(b: BodyView, w: Worn, flat: boolean): void {
  const rows = new Map<number, Span>();
  const long = w.top.tail?.ramp !== undefined || (w.bottom.ramp === 'top' && w.bottom.kind === 'skirt');
  for (let y = 15; y < 22; y++) {
    const [own, shown] = rowOf(b, w, y, flat);
    rows.set(y, shown);
    for (let x = shown.from; x <= shown.to; x++) b.upper(x, y, clothAt(w, facingAt(b, x, shown), y, shadeAt(b, w, x, y, own, long), 'top')!);
  }
  paintMarks(b, w, rows, b.upper);
}
