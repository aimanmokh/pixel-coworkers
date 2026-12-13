import { ISO_H, ISO_W } from './iso-proj';
import { GROUND_TARGETS, NIGHT_MAX_RATIO, rekey, ROAD_PAINT, type ColourCount, type GroundWhen } from './ground-palette';
import { SPRITES } from './sprites/index';
import { PALETTE } from './sprites/palette';
import { TRANSPARENT } from './sprites/format';

/**
 * Air over the scene. By day a light haze settles on the far ground in two flat steps (no
 * vignette); the ground tiles are re-keyed to the colour judge's lawn and street colours, by day
 * and by night. Night light itself lives in iso-light.ts.
 */

export const HORIZON = 150;
const HAZE = '#dfe8ee';

/** `rgb(r,g,b)` or `#rrggbb` with an alpha. */
export function withAlpha(colour: string, a: number): string {
  const m = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(colour);
  if (m) return `rgba(${m[1]},${m[2]},${m[3]},${a})`;
  const n = parseInt(colour.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Daytime haze over the far ground: two flat translucent steps with a hard edge each. */
export function drawHaze(ctx: CanvasRenderingContext2D, night: boolean): void {
  if (night) return;
  ctx.fillStyle = withAlpha(HAZE, 0.32);
  ctx.fillRect(0, HORIZON, ISO_W, 14);
  ctx.fillStyle = withAlpha(HAZE, 0.16);
  ctx.fillRect(0, HORIZON + 14, ISO_W, 26);
}

/** A light veil of air over the whole ground by day, so the lawn and street sit back behind the office. */
export function drawGroundVeil(ctx: CanvasRenderingContext2D, night: boolean): void {
  if (night) return;
  ctx.fillStyle = withAlpha(HAZE, 0.1);
  ctx.fillRect(0, HORIZON, ISO_W, ISO_H - HORIZON);
}

function coloursOf(name: string): ColourCount[] {
  const sprite = SPRITES.get(name);
  if (!sprite) return [];
  const counts = new Map<string, number>();
  for (const frame of sprite.frames) {
    for (const row of frame) {
      for (const ch of row) {
        if (ch === TRANSPARENT) continue;
        const hex = (sprite.palette?.[ch] ?? PALETTE[ch] ?? '').slice(0, 7).toLowerCase();
        if (hex) counts.set(hex, (counts.get(hex) ?? 0) + 1);
      }
    }
  }
  return [...counts].map(([hex, count]) => ({ hex, count }));
}

const groundMaps = new Map<GroundWhen, Map<number, number>>();

function groundMap(when: GroundWhen): Map<number, number> {
  const hit = groundMaps.get(when);
  if (hit) return hit;
  const map = new Map<number, number>();
  for (const [name, target] of Object.entries(GROUND_TARGETS[when])) {
    for (const [from, to] of rekey(coloursOf(name), target, when === 'night' ? NIGHT_MAX_RATIO : Infinity)) {
      const key = parseInt(from.slice(1), 16);
      if (!map.has(key)) map.set(key, parseInt(to.slice(1), 16));
    }
  }
  if (when === 'night') map.set(parseInt(ROAD_PAINT.day.slice(1), 16), parseInt(ROAD_PAINT.night.slice(1), 16));
  groundMaps.set(when, map);
  return map;
}

/** Re-key the ground tiles already drawn below the horizon to the day (winter day) or night ground colours. */
export function regradeGround(g: CanvasRenderingContext2D, night: boolean, winter = false): void {
  const map = groundMap(night ? 'night' : winter ? 'winter' : 'day');
  if (map.size === 0) return;
  const img = g.getImageData(0, HORIZON, ISO_W, ISO_H - HORIZON);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const to = map.get((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
    if (to === undefined) continue;
    d[i] = (to >> 16) & 255;
    d[i + 1] = (to >> 8) & 255;
    d[i + 2] = to & 255;
  }
  g.putImageData(img, 0, HORIZON);
}
