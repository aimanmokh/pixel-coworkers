/**
 * Pixel-art drawn one fillRect at a time (signs, boards, posters, piers) never changes between
 * frames; thousands of tiny fills a frame is what makes a software-rendered canvas crawl. Such a
 * drawing is painted once into its own small canvas, in the same coordinates, and stamped with a
 * single drawImage after that. The key names what the drawing depends on; its place is part of the entry.
 */

/** Where the drawing can reach, in the coordinates it paints in (scene px). */
export interface Bounds {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

const LIMIT = 600;
const cache = new Map<string, HTMLCanvasElement>();

export function clearBaked(): void {
  cache.clear();
}

function bake(b: Bounds, x: number, y: number, paint: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.ceil(b.x1) - x + 1;
  c.height = Math.ceil(b.y1) - y + 1;
  const g = c.getContext('2d')!;
  g.translate(-x, -y);
  paint(g);
  return c;
}

/** Draw `paint` into `ctx` through the cache; `bounds` must hold everything it paints. */
export function drawBaked(ctx: CanvasRenderingContext2D, key: string, bounds: Bounds, paint: (g: CanvasRenderingContext2D) => void): void {
  if (typeof document === 'undefined') return paint(ctx);
  const [x, y] = [Math.floor(bounds.x0), Math.floor(bounds.y0)];
  const id = `${key}@${x},${y}`;
  let c = cache.get(id);
  if (c) {
    cache.delete(id);
  } else {
    c = bake(bounds, x, y, paint);
    if (cache.size >= LIMIT) cache.delete(cache.keys().next().value!);
  }
  cache.set(id, c);
  ctx.drawImage(c, x, y);
}
