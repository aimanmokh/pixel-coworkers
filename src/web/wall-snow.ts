import { isoPoint, type Item } from './iso-proj';
import { pixelEdge, pixelPoly, type Pt } from './iso-pixel';
import { LOW_WALL_H, type Run } from './iso-walls';
import { SNOW_CAP } from './sprite-fx';

/**
 * Snow lying on the cut-away outer walls: a cool white layer one pixel proud of each wall's cap,
 * with a blue-grey shaded front edge, so it reads as snow and not as the warm white cap itself.
 */

const up = (p: Pt, h: number): Pt => [p[0], p[1] - h];

/**
 * Snow lying on a box's top `h` px up (a wall run, a pier): two pixels proud, so it reads as snow
 * and not as the warm white cap, over a cool shaded edge on both faces turned to us (SITE-05).
 */
export function drawBoxSnow(ctx: CanvasRenderingContext2D, box: readonly [number, number, number, number], h: number): void {
  const [x0, y0, x1, y1] = box;
  const [a, b, c, d] = [isoPoint(x0, y0), isoPoint(x1, y0), isoPoint(x1, y1), isoPoint(x0, y1)].map((p) => up(p, h));
  for (const lift of [2, 1, 0]) pixelPoly(ctx, [up(a!, lift), up(b!, lift), up(c!, lift), up(d!, lift)], SNOW_CAP.lit);
  pixelEdge(ctx, d!, c!, SNOW_CAP.shade);
  pixelEdge(ctx, b!, c!, SNOW_CAP.shade);
}

/** The snow on top of one wall run. */
export function drawRunSnow(ctx: CanvasRenderingContext2D, run: Run): void {
  drawBoxSnow(ctx, run.box, LOW_WALL_H);
}

/** A wall item that, in snow, carries its snow (drawn with the wall, so it sorts with it). */
export function withRunSnow(item: Item, run: Run, snow: boolean): Item {
  if (!snow) return item;
  return { ...item, draw: (ctx) => { item.draw(ctx); drawRunSnow(ctx, run); } };
}
