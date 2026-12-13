import { pixelPoly } from './iso-pixel';
import { groundPoint } from './iso-proj';
import { hashString } from './person';
import { CROSSING, groundKind, KERB_Y, LAMPS, PAVEMENT, ROAD, TREES, type GroundKind } from './street-layout';
import { SITE_PATHS } from './site-garden';
import { weatherNow, wetness } from './weather';
import { sceneMonth } from './season';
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

/** The ground at this hour, in the scene clock's weather and season. */
export function groundWeatherAt(hour: number): GroundWeather {
  return { night: isNight(hour), wet: wetness(), snow: weatherNow() === 'snow', autumn: isAutumn(sceneMonth()) };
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
  return [...out, ...gardenPuddles()];
})();

/** Puddles in the garden's paving (SITE-17): one tile in six of the walk, its branch and the plaza, small, never over an edge. */
function gardenPuddles(): Puddle[] {
  return SITE_PATHS.flatMap((r) =>
    Array.from({ length: r.w * r.h }, (_, i) => [r.x + (i % r.w), r.y + Math.floor(i / r.w)] as const)
      .filter(([x, y]) => hashString(`gpuddle${x},${y}`) % 6 === 0)
      .map(([x, y]) => ({ x: x + 0.5, y: y + 0.5, r: 4 + (hashString(`gpr${x},${y}`) % 3) })),
  );
}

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

/** Snow by ground kind: a bright field on the lawn, a raised white kerb ridge, trodden blue-grey slush on the paths; the road is salted clear. */
const SNOW_SURFACE: Readonly<Partial<Record<GroundKind, readonly [day: string, night: string]>>> = {
  grass: ['#e6edf4', '#59627c'],
  kerb: ['#d3dbe6', '#4f5873'],
  'kerb-far': ['#d3dbe6', '#4f5873'],
  sidewalk: ['#a3afc3', '#343e5a'],
  paving: ['#a9b4c8', '#38425e'],
};
const SNOW_GLINT = { day: '#ffffff', night: '#6c7692' } as const;
/** Clumps of old snow left on the paths. */
const SLUSH_CLUMP = { day: '#d6dee9', night: '#4d566f' } as const;

/** The colour a ground kind takes under snow (null: none settles). */
export function snowSurface(kind: GroundKind, night: boolean): string | null {
  const c = SNOW_SURFACE[kind];
  return c ? c[night ? 1 : 0] : null;
}

function tilePoly(x: number, y: number): [number, number][] {
  return [groundPoint(x, y), groundPoint(x + 1, y), groundPoint(x + 1, y + 1), groundPoint(x, y + 1)];
}

function snowSpeck(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, colour: string, w: number): void {
  const [gx, gy] = groundPoint(x + 0.5, y + 0.5);
  ctx.fillStyle = colour;
  ctx.fillRect(Math.round(gx) - 6 + (h % 12), Math.round(gy) - 2 + ((h >>> 5) % 5), w, 1);
}

const within = (x: number, y: number, r: { x: number; y: number; w: number; h: number }): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** Which way people walk over a tile (their footprints run that way): the garden walk along y; its branch, the plaza and both pavements along x; elsewhere none. */
export function treadAxis(x: number, y: number): 'x' | 'y' | null {
  const [walk, ...rest] = SITE_PATHS;
  if (walk && within(x, y, walk)) return 'y';
  if (rest.some((r) => within(x, y, r))) return 'x';
  const kind = groundKind(x, y);
  return kind === 'sidewalk' && y >= PAVEMENT.from - 1 ? 'x' : null;
}

const TREAD = { day: '#8996ad', night: '#29314b' } as const;

/** Footprints pressed into the slush along a trodden way: left and right steps, staggered, on two lines (SITE-04, SITE-F03). */
function drawTread(ctx: CanvasRenderingContext2D, x: number, y: number, axis: 'x' | 'y', night: boolean): void {
  ctx.fillStyle = night ? TREAD.night : TREAD.day;
  const h = hashString(`tread${x},${y}`);
  for (let k = 0; k < 4; k++) {
    const along = (k + ((h >>> k) % 3) * 0.1) / 4;
    const across = (k % 2 === 0 ? 0.36 : 0.52) + ((h >>> (k + 4)) % 2) * 0.12;
    const [px, py] = axis === 'y' ? groundPoint(x + across, y + along) : groundPoint(x + along, y + across);
    ctx.fillRect(Math.round(px), Math.round(py), 2, 1);
  }
}

/** Snow on the lawn and kerbs with a few glints; trodden slush with footprints and clumps of old snow on the paths; the road stays clear. */
export function drawSnowGround(ctx: CanvasRenderingContext2D, tiles: readonly (readonly [number, number])[], night: boolean): void {
  for (const [x, y] of tiles) {
    const kind = groundKind(x, y);
    const colour = snowSurface(kind, night);
    if (!colour) continue;
    pixelPoly(ctx, tilePoly(x, y), colour);
    const h = hashString(`snow${x},${y}`);
    const path = kind === 'sidewalk' || kind === 'paving';
    const axis = path ? treadAxis(x, y) : null;
    if (axis) drawTread(ctx, x, y, axis, night);
    else if (path && h % 2 === 0) snowSpeck(ctx, x, y, h, night ? SLUSH_CLUMP.night : SLUSH_CLUMP.day, 3);
    else if (!path && h % 3 === 0) snowSpeck(ctx, x, y, h, night ? SNOW_GLINT.night : SNOW_GLINT.day, 1);
  }
}

const SHEEN = { day: '#dbe3ee', night: '#565f80' } as const;
const SHEEN_ON: ReadonlySet<GroundKind> = new Set(['road', 'crossing', 'sidewalk', 'paving']);

/** A streak of wet shine along the street (the iso x direction: two pixels across for one down). */
function shineStreak(ctx: CanvasRenderingContext2D, x: number, y: number, length: number): void {
  const [ax, ay] = groundPoint(x, y);
  for (let i = 0; i < length; i++) ctx.fillRect(Math.round(ax) + i, Math.round(ay) + Math.floor(i / 2), 1, 1);
}

/** Wet road and pavement in rain: streaks of reflected sky along the street, denser on the asphalt. */
export function drawWetSheen(ctx: CanvasRenderingContext2D, tiles: readonly (readonly [number, number])[], night: boolean): void {
  ctx.save();
  ctx.fillStyle = night ? SHEEN.night : SHEEN.day;
  // At night the wet street is dark glass: fewer, fainter streaks, so the lamp reflections lead.
  const strength = night ? 0.45 : 1;
  for (const [x, y] of tiles) {
    const kind = groundKind(x, y);
    if (!SHEEN_ON.has(kind)) continue;
    const h = hashString(`sheen${x},${y}`);
    const road = kind === 'road' || kind === 'crossing';
    const streaks = road ? (night ? 1 : 2) : night ? 0 : h % 2;
    for (let k = 0; k < streaks; k++) {
      const hk = h >>> (k * 8);
      ctx.globalAlpha = (0.35 + (hk % 3) * 0.12) * strength;
      shineStreak(ctx, x + ((hk % 7) / 10), y + (((hk >>> 3) % 9) / 10), 6 + (hk % 10));
    }
  }
  ctx.restore();
}

const REFLECTION = '#ffcc7a';

/** At night on a wet street each lamp shows as a broken column of light running down the road toward us. */
export function drawLampReflections(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = REFLECTION;
  for (const [lx, ly] of LAMPS) {
    const [fx, fy] = groundPoint(lx + 0.5, ly + 1.6);
    for (let d = 0; d < 40; d += 3) {
      ctx.globalAlpha = 0.6 * (1 - d / 40);
      const w = d < 15 ? 4 : 2;
      ctx.fillRect(Math.round(fx) - w / 2 + ((d / 3) % 2), Math.round(fy) + d, w, 2);
    }
  }
  ctx.restore();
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

/** How the open-air deck looks in this weather: a snow cover (its board seams showing through), or how wet it is (0 dry). */
export interface DeckWeather {
  readonly cover: { readonly snow: string; readonly seam: string } | null;
  readonly wet: number;
}

const DECK_SNOW = { snow: '#eef2f7', seam: '#c3cddb' } as const;

export function deckWeatherLook(snow: boolean, wet: number): DeckWeather | null {
  if (snow) return { cover: DECK_SNOW, wet: 0 };
  return wet > 0 ? { cover: null, wet } : null;
}

/**
 * Snow lying on the terrace boards, or the boards darkened and shining in the wet (BACK-15). Drawn
 * with the floor, before the open-air night grade, so it takes the night like the deck does.
 */
export function drawDeckWeather(ctx: CanvasRenderingContext2D, tiles: readonly (readonly [number, number])[], look: DeckWeather): void {
  ctx.save();
  for (const [x, y] of tiles) {
    if (look.cover) {
      pixelPoly(ctx, tilePoly(x, y), look.cover.snow);
      ctx.fillStyle = look.cover.seam;
      for (const t of [0.25, 0.5, 0.75]) shineStreak(ctx, x + 0.08, y + t, 10 + (hashString(`deck${x},${y},${t}`) % 8));
      continue;
    }
    ctx.globalAlpha = 0.26 * look.wet;
    pixelPoly(ctx, tilePoly(x, y), '#26304a');
    ctx.globalAlpha = 0.55 * look.wet;
    ctx.fillStyle = SHEEN.day;
    shineStreak(ctx, x + 0.1 + (hashString(`dsheen${x},${y}`) % 5) / 10, y + 0.4, 8);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

