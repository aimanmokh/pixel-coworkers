import { drawBaked } from './baked';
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

/**
 * A soft pool of light on the floor: a smooth radial falloff squashed to a 2:1 ellipse, `r` tiles
 * across. The user prefers smooth, warm light at night over stepped rings (review round 2).
 */
export function softPool(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, colour: string, strength: number): void {
  const [rx, ry] = tileEllipse(r);
  if (rx <= 0) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  grad.addColorStop(0, withAlpha(colour, strength));
  grad.addColorStop(0.55, withAlpha(colour, strength * 0.45));
  grad.addColorStop(1, withAlpha(colour, 0));
  ctx.fillStyle = grad;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
}

/** A pool that stays where it is (ceiling lights, lamps, screens): painted once, stamped after that. */
export function staticPool(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, colour: string, strength: number): void {
  const [rx, ry] = tileEllipse(r);
  if (rx <= 0) return;
  const bounds = { x0: cx - rx, y0: cy - ry, x1: cx + rx, y1: cy + ry };
  drawBaked(ctx, `pool|${r}|${colour}|${strength}|${cx}|${cy}`, bounds, (g) => softPool(g, cx, cy, r, colour, strength));
}

function withAlpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}
