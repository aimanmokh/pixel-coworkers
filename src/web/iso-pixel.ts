/**
 * Crisp pixel shapes for code-drawn parts of the scene (walls, shadows). Canvas paths are
 * anti-aliased, which turns into soft blurry edges once the 1x scene is scaled up; these fill
 * whole pixels column by column, so iso edges come out as clean 2:1 stairs like the sprites.
 */

export type Pt = readonly [number, number];

/** Top and bottom of a convex polygon along the vertical line x = sx, or null if it misses. */
function spanAt(pts: readonly Pt[], sx: number): [number, number] | null {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i]!;
    const [bx, by] = pts[(i + 1) % pts.length]!;
    if ((ax <= sx && bx >= sx) || (bx <= sx && ax >= sx)) {
      if (ax === bx) {
        lo = Math.min(lo, ay, by);
        hi = Math.max(hi, ay, by);
      } else {
        const y = ay + ((sx - ax) / (bx - ax)) * (by - ay);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
    }
  }
  return hi > lo ? [lo, hi] : null;
}

/** Fill a convex polygon with whole pixels (no anti-aliasing). */
export function pixelPoly(ctx: CanvasRenderingContext2D, pts: readonly Pt[], fill: string): void {
  const xs = pts.map((p) => p[0]);
  const x0 = Math.round(Math.min(...xs));
  const x1 = Math.round(Math.max(...xs));
  ctx.fillStyle = fill;
  for (let cx = x0; cx < x1; cx++) {
    const span = spanAt(pts, cx + 0.5);
    if (!span) continue;
    const top = Math.round(span[0]);
    const bottom = Math.round(span[1]);
    if (bottom > top) ctx.fillRect(cx, top, 1, bottom - top);
  }
}

/** A 1 px line along a slanted (2:1) or flat edge, one pixel per column. */
export function pixelEdge(ctx: CanvasRenderingContext2D, a: Pt, b: Pt, colour: string): void {
  const [ax, ay] = a;
  const [bx, by] = b;
  ctx.fillStyle = colour;
  if (Math.round(ax) === Math.round(bx)) {
    const top = Math.round(Math.min(ay, by));
    ctx.fillRect(Math.round(ax) - (ax > bx ? 1 : 0), top, 1, Math.max(1, Math.round(Math.max(ay, by)) - top));
    return;
  }
  const x0 = Math.round(Math.min(ax, bx));
  const x1 = Math.round(Math.max(ax, bx));
  for (let cx = x0; cx < x1; cx++) {
    const t = (cx + 0.5 - ax) / (bx - ax);
    ctx.fillRect(cx, Math.round(ay + t * (by - ay)), 1, 1);
  }
}

/** A vertical 1 px line at screen x from y0 to y1. */
export function pixelColumn(ctx: CanvasRenderingContext2D, x: number, y0: number, y1: number, colour: string): void {
  ctx.fillStyle = colour;
  const top = Math.round(Math.min(y0, y1));
  ctx.fillRect(Math.round(x), top, 1, Math.max(1, Math.round(Math.max(y0, y1)) - top));
}
