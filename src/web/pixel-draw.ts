import { ellipseSpans, poolRings, tileEllipse } from './pixel-light';

/** Canvas helpers for pixel light: whole-pixel ellipses and checkered rims (no anti-aliasing, no gradients). */

/** A filled pixel ellipse; `checker` keeps only every other pixel (a 50% ordered dither). */
export function fillEllipse(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, checker = false, hole = 0): void {
  const x0 = Math.round(cx);
  const y0 = Math.round(cy);
  const inner = hole > 0 ? new Map(ellipseSpans(rx * hole, ry * hole)) : null;
  for (const [dy, half] of ellipseSpans(rx, ry)) {
    const y = y0 + dy;
    const skip = inner?.get(dy) ?? 0;
    if (!checker && skip === 0) {
      ctx.fillRect(x0 - half, y, half * 2, 1);
      continue;
    }
    for (let x = x0 - half; x < x0 + half; x++) {
      if (Math.abs(x - x0 + 0.5) < skip) continue;
      if (checker && (x + y) % 2 !== 0) continue;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

/**
 * A pool of light on the floor: a circle of `r` tiles drawn as stepped 2:1 rings (a checkered rim,
 * then two solid steps), each a flat translucent fill, added onto what is below.
 */
export function drawPool(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, colour: string, strength: number): void {
  const [rx, ry] = tileEllipse(r);
  ctx.save();
  ctx.fillStyle = colour;
  for (const ring of poolRings(strength)) {
    ctx.globalAlpha = ring.alpha;
    fillEllipse(ctx, cx, cy, rx * ring.scale, ry * ring.scale, ring.dither);
  }
  ctx.restore();
}

/** A round pixel disc (sun, moon, a lamp's bloom). */
export function fillDisc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  fillEllipse(ctx, cx, cy, r + 0.5, r + 0.5);
}
