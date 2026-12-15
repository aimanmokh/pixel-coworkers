import type { BodyView } from '../body-view';
import { CX, PixelGrid, rnd, wrap } from '../pixels';
import type { Neck } from './garments';
import { spanOf } from './round';
import type { Shade, Worn } from './worn';

/** Bags, and the collars, scarves and hoods that go over the neck after the head is drawn. */

export function backpack(b: BodyView, w: Worn): void {
  const [light, mid, dark] = w.ink('accent');
  const middle = CX - 4.3 * b.sin;
  const { from, to } = spanOf(middle, Math.sqrt((3.1 * b.cos) ** 2 + (1.6 * b.sin) ** 2), b.sin);
  for (let y = 15; y < 22; y++) {
    const inset = y === 15 && to - from > 2 ? 1 : 0;
    const first = from + inset;
    const last = to - inset;
    for (let x = first; x <= last; x++) {
      const seam = y === 18 && b.cos < -0.4 && x > first && x < last;
      b.upper(x, y, x === last || y === 21 || seam ? dark : y === 16 && x < last - 1 ? light : mid);
    }
  }
  if (b.cos >= -0.5) return;
  const buckle = rnd(middle - 0.5);
  b.upper(buckle, 19, w.ink('gold')[0]);
  b.upper(buckle + 1, 19, w.ink('gold')[1]);
}

/** A canvas bag on the shoulder; the bag itself swings a column. */
export function tote(b: BodyView, w: Worn): void {
  const [light, mid, dark] = w.ink('cream');
  const swing = Math.sign(b.dangle);
  const middle = CX + 5.4 * b.cos;
  const { from, to } = spanOf(middle, Math.sqrt((1.6 * b.cos) ** 2 + (2.2 * b.sin) ** 2), b.sin);
  for (const y of [16, 17, 18]) b.upper(rnd(CX + (3.6 + 0.6 * (y - 16)) * b.cos), y, dark);
  for (let y = 19; y < 24; y++) {
    for (let x = from; x <= to; x++) b.upper(x + swing, y, x === to || y === 23 ? dark : x === from ? light : mid);
  }
  if (Math.abs(b.cos) >= 0.6) return;
  const badge = rnd(middle - 0.5) + swing;
  b.upper(badge, 21, w.ink('accent')[1]);
  b.upper(badge + 1, 21, w.ink('accent')[1]);
}

/** A hood hangs down the back: lit at the top, dark at its lowest row. */
function shadeOf(n: Neck, away: boolean, y: number, farEdge: boolean): Shade {
  if (n.hood && away) return y === Math.max(...n.back) ? 2 : y < 16 ? 0 : 1;
  return (farEdge ? n.edge ?? 2 : n.shade ?? 1) as Shade;
}

/** One collar, under any before it and as if nothing else covered it; what the head hides is left out when the layers are stacked. */
function collar(b: BodyView, w: Worn, n: Neck, grid: PixelGrid): void {
  const away = b.cos < -0.2;
  const profile = Math.abs(b.sin) > 0.86 && b.cos > -0.3;
  const ramp = w.ink(n.ramp);
  const middle = CX - (n.off ?? 0) * b.sin;
  for (const y of new Set([...n.front, ...n.back])) {
    if (!away && !profile && !n.front.includes(y)) continue;
    const tuck = n.hood && b.cos < 0.2 && (y === Math.min(...n.back) || y === Math.max(...n.back)) ? -0.7 : 0;
    const half = Math.sqrt(((n.half[0] + tuck) * b.cos) ** 2 + ((n.half[1] + tuck) * b.sin) ** 2);
    const { from, to } = spanOf(middle, half, b.sin);
    for (let x = from; x <= to; x++) {
      const f = wrap(Math.asin(Math.max(-1, Math.min(1, (x - middle) / half))) - b.angle);
      const ahead = (x - CX) * b.sin;
      if (Math.abs(f) < (n.gap ?? 0) || (profile && ((y < 15 && ahead > 0) || (n.hood && ahead > -1)))) continue;
      const [px, py] = b.placed(x, y);
      if (grid.at(px, py) === 0) grid.px(px, py, ramp[shadeOf(n, away, y, x === to && to - from > 2)]);
    }
  }
}

export function collars(b: BodyView, w: Worn): PixelGrid | null {
  if (w.necks.length === 0) return null;
  const grid = new PixelGrid();
  for (const n of w.necks) collar(b, w, n, grid);
  return grid;
}
