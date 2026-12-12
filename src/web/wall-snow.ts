import { isoPoint, type Item } from './iso-proj';
import { pixelEdge, pixelPoly, type Pt } from './iso-pixel';
import { LOW_WALL_H, type Run } from './iso-walls';
import { SNOW_CAP } from './sprite-fx';

/**
 * Snow lying on the cut-away outer walls: a cool white layer one pixel proud of each wall's cap,
 * with a blue-grey shaded front edge, so it reads as snow and not as the warm white cap itself.
 */

const up = (p: Pt, h: number): Pt => [p[0], p[1] - h];

/** The snow on top of one wall run. */
export function drawRunSnow(ctx: CanvasRenderingContext2D, run: Run): void {
  const [x0, y0, x1, y1] = run.box;
  const [a, b, c, d] = [isoPoint(x0, y0), isoPoint(x1, y0), isoPoint(x1, y1), isoPoint(x0, y1)].map((p) => up(p, LOW_WALL_H));
  pixelPoly(ctx, [up(a!, 1), up(b!, 1), up(c!, 1), up(d!, 1)], SNOW_CAP.lit);
  pixelPoly(ctx, [a!, b!, c!, d!], SNOW_CAP.lit);
  const front: [Pt, Pt] = run.axis === 'x' ? [d!, c!] : [b!, c!];
  pixelEdge(ctx, front[0], front[1], SNOW_CAP.shade);
}

/** A wall item that, in snow, carries its snow (drawn with the wall, so it sorts with it). */
export function withRunSnow(item: Item, run: Run, snow: boolean): Item {
  if (!snow) return item;
  return { ...item, draw: (ctx) => { item.draw(ctx); drawRunSnow(ctx, run); } };
}
