import type { BodyView } from '../body-view';
import { CX, rnd } from '../pixels';
import type { Skirt } from './garments';
import { clothAt, facingAt, paintMarks, spanOf, type Span } from './round';
import type { Shade, Worn } from './worn';

/** Cloth below the waist: skirts, the tails of tunics and aprons, and a lap when seated. */

/** One row of cloth hanging from the waist; the stride and the sway move the hem most. */
function hangingRow(b: BodyView, y: number, last: number, waist: number, flare: number, sway: number): Span {
  const t = (y - 21) / Math.max(1, last - 21);
  const w = waist + flare * t;
  const half = Math.sqrt((w * b.cos) ** 2 + ((w - 0.9) * b.sin) ** 2);
  return spanOf(CX + b.swing * 1.1 * t * b.sin + sway * Math.min(1, Math.max(0, t)) ** 1.25, half, b.sin);
}

function foldShade(folds: Skirt['folds'], x: number, { from, to }: Span, y: number, last: number): Shade {
  if (folds === 'pleat') return x === to ? 2 : y <= 22 ? 1 : (x - from) % 2 === 0 ? 0 : 2;
  if (x === to || (y === last && folds !== 'plain')) return 2;
  if (folds === 'soft') return (x - from) % 4 === 2 && y > 22 ? 2 : x === from + 1 ? 0 : 1;
  if (x === from + 1 || x === from + 2) return 0;
  return x === to - 2 && y > 23 ? 2 : 1;
}

export function outfitSkirt(b: BodyView, w: Worn): void {
  if (w.bottom.kind !== 'skirt') return;
  const { to: last, half, flare, folds, hem } = w.bottom;
  for (let y = 21; y <= last; y++) {
    const row = hangingRow(b, y, last, half, flare, b.clothSway);
    const trimmed = y === last && hem !== undefined;
    const ramp = trimmed ? w.ink(hem) : w.cloth;
    for (let x = row.from; x <= row.to; x++) {
      const shade = foldShade(folds, x, row, y, last) - (trimmed && x < row.to ? 1 : 0);
      b.under.px(x, y + (y < 23 ? b.bob : 0), ramp[(shade + 3) % 3]!);
    }
  }
}

/** Rows of cloth it takes to swing as far as a skirt. */
const FULL_SWING_ROWS = 5;

/** Cloth that hangs below the hem of a top: a tunic, sampin, apron or cardigan. */
export function outfitTail(b: BodyView, w: Worn): void {
  const { tail } = w.top;
  if (!tail) return;
  const last = tail.to + (tail.to < 23 ? b.bob : 0);
  // Only a sliver of an apron shows from behind, too thin to swing; short cloth swings less than a skirt.
  const sliver = tail.ramp === undefined && b.cos < 0.1;
  const sway = sliver ? 0 : b.clothSway * ((tail.to - 21) / FULL_SWING_ROWS);
  const rows = new Map<number, Span>();
  for (let y = 21 + b.bob; y <= last; y++) {
    const row = hangingRow(b, y, last, b.look.sex === 'm' ? 4.1 : 4, tail.flare, sway);
    const own = Math.min(y, tail.to);
    rows.set(own, row);
    for (let x = row.from; x <= row.to; x++) {
      const colour = clothAt(w, facingAt(b, x, row), own, x === row.to || y === last ? 2 : x === row.from + 1 ? 0 : 1, tail.ramp);
      if (colour !== null) b.under.px(x, y, colour);
    }
  }
  const below = new Map([...rows].filter(([y]) => y > 21));
  paintMarks(b, w, below, (x, y, colour) => b.under.px(x, y + last - tail.to, colour));
}

/** Seated in a skirt or tunic: one piece of cloth over both thighs, then down the shins. */
export function outfitLap(b: BodyView, w: Worn): void {
  const skirt = w.bottom.kind === 'skirt' ? w.bottom : null;
  if (b.cos < -0.2) {
    for (const y of skirt ? [22, 23] : []) for (let x = 4; x < 10; x++) b.under.px(x, y, w.cloth[y === 22 && x < 9 ? 1 : 2]);
    return;
  }
  const hip = Math.sqrt((4 * b.cos) ** 2 + (3 * b.sin) ** 2);
  const reach = 2.4 * b.sin;
  const row: Span = { half: hip, from: rnd(CX - hip + Math.min(0, reach) + 0.01), to: rnd(CX + hip + Math.max(0, reach) - 1) };
  const { tail } = w.top;
  const cloth = tail?.ramp !== undefined && tail.to > 22 ? w.ink(tail.ramp) : skirt ? w.cloth : null;
  if (cloth) {
    for (const y of [22, 23]) {
      b.under.row(y, row.from, row.to, cloth[y === 22 && Math.abs(b.sin) < 0.5 ? 0 : 1]);
      b.under.px(row.to, y, cloth[2]);
    }
    paintMarks(b, w, new Map([[22, row], [23, row]]), (x, y, colour) => b.under.px(x, y, colour));
  }
  if (skirt) shinCloth(b, w, skirt);
}

function shinCloth(b: BodyView, w: Worn, skirt: Skirt): void {
  const knee = CX + 2.4 * b.sin;
  const half = Math.sqrt((4 * b.cos) ** 2 + (1.8 * b.sin) ** 2);
  const from = rnd(knee - half + 0.01);
  const to = rnd(knee + half - 1);
  for (let y = 24; y <= skirt.to; y++) {
    const ramp = y === skirt.to && skirt.hem !== undefined ? w.ink(skirt.hem) : w.cloth;
    b.under.row(y, from, to, ramp[1]);
    b.under.px(to, y, ramp[2]);
    for (let x = from + 1; skirt.folds === 'pleat' && x <= to; x += 2) b.under.px(x, y, w.cloth[2]);
  }
}
