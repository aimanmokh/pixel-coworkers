import { pixelPoly } from './iso-pixel';
import { groundPoint } from './iso-proj';
import { hashString } from './person';
import { CROSSING, groundKind, KERB_Y, LAMPS, ROAD, TREES, type GroundKind } from './street-layout';
import { weatherNow, wetness } from './weather';
import { isNight } from './world';

/**
 * Weather and season lying on the ground, baked into the backdrop with the tiles: puddles along the
 * gutters and in dips of the pavement (drying for an hour after rain; at night the sodium lamps
 * show in the ones near them), snow on everything but the road, and fallen leaves in autumn,
 * thickest under the trees.
 */

export interface GroundWeather {
  readonly night: boolean;
  /** 1 raining, 0.6 drying, 0 dry. */
  readonly wet: number;
  readonly snow: boolean;
  readonly autumn: boolean;
}

/** Autumn: September to November (northern hemisphere, like the trees). */
export const isAutumn = (month: number): boolean => month >= 8 && month <= 10;

export function groundWeatherAt(hour: number, d = new Date()): GroundWeather {
  return { night: isNight(hour), wet: wetness(d), snow: weatherNow(d) === 'snow', autumn: isAutumn(d.getMonth()) };
}

/** A puddle: centre tile point and half-width in px. */
export interface Puddle {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/** Puddles along both gutters and in a few pavement dips, the same every time (hashed on the tile). */
export const PUDDLES: readonly Puddle[] = (() => {
  const out: Puddle[] = [];
  for (let x = -24; x < 64; x++) {
    if (x >= CROSSING.from - 1 && x <= CROSSING.to + 1) continue;
    const h = hashString(`puddle${x}`);
    if (h % 4 === 0) out.push({ x: x + 0.5, y: ROAD.from + 0.35, r: 6 + (h % 7) });
    if ((h >>> 4) % 5 === 0) out.push({ x: x + 0.3, y: ROAD.to + 0.65, r: 5 + ((h >>> 8) % 6) });
    if ((h >>> 12) % 9 === 0) out.push({ x: x + 0.5, y: KERB_Y - 1.4, r: 4 + ((h >>> 16) % 4) });
  }
  return out;
})();

const PUDDLE = { day: '#8a9bb0', dayHi: '#c9d6e3', night: '#262c40', nightHi: '#3d4660', sodium: '#c99a55' } as const;

/** Stepped 2:1 ellipse in whole pixels. */
function blob(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number): void {
  const ry = Math.max(1, Math.round(rx / 2));
  for (let dy = -ry; dy <= ry; dy++) {
    const half = Math.round(rx * Math.sqrt(1 - (dy / (ry + 0.5)) ** 2));
    if (half > 0) ctx.fillRect(Math.round(cx) - half, Math.round(cy) + dy, half * 2, 1);
  }
}

/** Whether a puddle lies in a street lamp's light (it then shows the lamp's reflection at night). */
export function litByLamp(p: Puddle): boolean {
  return LAMPS.some(([lx, ly]) => Math.abs(p.x - (lx + 0.5)) < 2.2 && Math.abs(p.y - (ly + 1.4)) < 2.2);
}

export function drawPuddles(ctx: CanvasRenderingContext2D, wet: number, night: boolean): void {
  for (const p of PUDDLES) {
    const [cx, cy] = groundPoint(p.x, p.y);
    const r = Math.max(2, Math.round(p.r * wet));
    ctx.fillStyle = night ? PUDDLE.night : PUDDLE.day;
    blob(ctx, cx, cy, r);
    ctx.fillStyle = night ? PUDDLE.nightHi : PUDDLE.dayHi;
    ctx.fillRect(Math.round(cx - r * 0.4), Math.round(cy) - 1, Math.max(1, Math.round(r * 0.5)), 1);
    if (!night || !litByLamp(p)) continue;
    ctx.fillStyle = PUDDLE.sodium;
    ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 1, 2, 3);
  }
}

const SNOW_ON: ReadonlySet<GroundKind> = new Set(['grass', 'paving', 'sidewalk', 'kerb', 'kerb-far']);
const SNOW = { day: '#e6edf4', dayHi: '#ffffff', night: '#59627c', nightHi: '#6c7692' } as const;

function tilePoly(x: number, y: number): [number, number][] {
  return [groundPoint(x, y), groundPoint(x + 1, y), groundPoint(x + 1, y + 1), groundPoint(x, y + 1)];
}

/** Snow lies on everything but the road (salted and driven clear), with a few glints. */
export function drawSnowGround(ctx: CanvasRenderingContext2D, tiles: readonly (readonly [number, number])[], night: boolean): void {
  for (const [x, y] of tiles) {
    if (!SNOW_ON.has(groundKind(x, y))) continue;
    pixelPoly(ctx, tilePoly(x, y), night ? SNOW.night : SNOW.day);
    const h = hashString(`snow${x},${y}`);
    if (h % 3 !== 0) continue;
    const [gx, gy] = groundPoint(x + 0.5, y + 0.5);
    ctx.fillStyle = night ? SNOW.nightHi : SNOW.dayHi;
    ctx.fillRect(Math.round(gx) - 6 + (h % 12), Math.round(gy) - 2 + ((h >>> 5) % 5), 1, 1);
  }
}

const LEAVES = { day: ['#d9822b', '#c25a2a', '#e0a840'], night: ['#4a3a34', '#3f3230', '#544636'] } as const;
const LEAF_ON: ReadonlySet<GroundKind> = new Set(['grass', 'paving', 'sidewalk', 'kerb', 'kerb-far']);

/** Tiles within 2.5 m of a street tree. */
function underTree(x: number, y: number): boolean {
  return TREES.some((t) => Math.abs(t.x - x) <= 2.5 && Math.abs(t.y - y) <= 2.5);
}

/** Fallen leaves: a few on most paths and lawns, drifts under the trees. */
export function drawStrewnLeaves(ctx: CanvasRenderingContext2D, tiles: readonly (readonly [number, number])[], night: boolean): void {
  const colours = night ? LEAVES.night : LEAVES.day;
  for (const [x, y] of tiles) {
    if (!LEAF_ON.has(groundKind(x, y))) continue;
    const h = hashString(`leaf${x},${y}`);
    const n = underTree(x, y) ? 4 + (h % 4) : h % 4 === 0 ? 1 : 0;
    const [gx, gy] = groundPoint(x + 0.5, y + 0.5);
    for (let k = 0; k < n; k++) {
      const hk = hashString(`leaf${x},${y},${k}`);
      ctx.fillStyle = colours[hk % 3]!;
      ctx.fillRect(Math.round(gx) - 10 + (hk % 20), Math.round(gy) - 4 + ((hk >>> 5) % 8), 2, 1);
    }
  }
}
