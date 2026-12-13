import { FRAME, insideFloor } from '../core/building';
import { WALL_ROWS } from '../core/office';
import { drawSprite, hasSprite } from './atlas';
import { hashString } from './person';
import { diamond, GROUND_LEFT, GROUND_ROWS, groundPoint, HALF_H, HALF_W, ISO_H, ISO_W, tileAt, WALL_H } from './iso-proj';
import { HORIZON } from './iso-atmosphere';
import { fallingPoint, type Weather } from './weather';
import { BUS_BAY, CENTRE_LINE_Y, CROSSING, groundKind, lawnEdges, ROAD, TACTILE, type GroundKind, type TileEdge } from './street-layout';
import { pixelEdge, pixelPoly, type Pt } from './iso-pixel';
import { ROAD_PAINT } from './ground-palette';
import { drawPuddles, drawSnowGround, drawStrewnLeaves, drawWetSheen, type GroundWeather } from './ground-weather';
import type { SceneGrade } from './scene-grade';

/**
 * The ground outside the office (lawn, paving, pavement, kerbs, road and its paint), its weather
 * (puddles, snow, autumn leaves, from ground-weather.ts) and what falls through the air in front of
 * everything (rain, snow, leaves).
 */

const GROUND_SPRITE: Readonly<Record<GroundKind, string>> = {
  grass: 'iso-grass',
  paving: 'iso-paving',
  sidewalk: 'iso-sidewalk',
  kerb: 'iso-kerb',
  'kerb-far': 'iso-kerb-far',
  road: 'iso-road',
  crossing: 'iso-crosswalk',
};

const GROUND_FALLBACK: Readonly<Record<GroundKind, string>> = {
  grass: '#6f9a5c',
  paving: '#d8d2c6',
  sidewalk: '#b9b3a8',
  kerb: '#8f8a80',
  'kerb-far': '#8f8a80',
  road: '#4a4a52',
  crossing: '#4a4a52',
};

/** One tile in n shows the kind's variant frame (daisies, a cracked slab, a manhole cover): rare enough not to read as a speckle. */
const VARIANT_EVERY: Readonly<Record<GroundKind, number>> = { grass: 19, sidewalk: 11, paving: 9, road: 23, kerb: Infinity, 'kerb-far': Infinity, crossing: Infinity };

/** Ground tiles reach past the street in every direction, so the scene has no dead edge. */
const REACH = 48;

/** Whether ground tile (x, y) shows on the canvas, below the horizon. */
function onCanvas(x: number, y: number): boolean {
  const [gx, gy] = groundPoint(x, y);
  return gx > -HALF_W && gx < ISO_W + HALF_W && gy + 2 * HALF_H > HORIZON && gy < ISO_H;
}

function groundTile(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const kind = groundKind(x, y);
  const [gx, gy] = groundPoint(x, y);
  const variant = hashString(`${x},${y}`) % VARIANT_EVERY[kind] === 0 ? 1 : 0;
  const sprite = GROUND_SPRITE[kind] === 'iso-paving' && !hasSprite('iso-paving') ? 'iso-sidewalk' : GROUND_SPRITE[kind];
  if (hasSprite(sprite) && drawSprite(ctx, sprite, gx, gy, { frame: variant })) return;
  diamond(ctx, gx, gy, GROUND_FALLBACK[kind]);
}

/**
 * The lane line of a one-way, two-lane street: a dashed white line between the lanes, 2 m on, 2 m
 * off, stopping 1 m short of the crossing on both sides. Drawn 2 px tall so it reads at fit; the
 * night re-key (ground-palette ROAD_PAINT) dims it with the asphalt.
 */
function drawLaneLine(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = ROAD_PAINT.day;
  for (let x = -GROUND_LEFT - REACH; x < FRAME.cols + REACH; x += 4) {
    if (x + 2 > CROSSING.from - 1 && x < CROSSING.to + 2) continue;
    const [ax, ay] = groundPoint(x, CENTRE_LINE_Y);
    for (let i = 0; i < 2 * 16; i++) ctx.fillRect(Math.round(ax) + i, Math.round(ay) + Math.floor(i / 2), 1, 2);
  }
}

/**
 * The give-way line across the road before the crossing. The zig-zag kerb markings are not painted:
 * at this size their 1 m zigs read as white cracks in the asphalt (round 2); the no-stopping zone
 * still holds (street-layout NO_STOPPING).
 */
function drawCrossingPaint(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = ROAD_PAINT.day;
  for (let y = ROAD.from; y <= ROAD.to; y += 0.5) {
    const [ax, ay] = groundPoint(CROSSING.from - 0.6, y);
    ctx.fillRect(Math.round(ax) - 2, Math.round(ay), 4, 1);
  }
}

/** Concrete edging where paving meets the lawn: a pale lit top, a grey seam on the paving side, a shaded face on edges facing us. */
const EDGING = {
  day: { top: '#f8f5ee', seam: '#bdb3a2', face: '#968c7b' },
  night: { top: '#625d6b', seam: '#38343f', face: '#2b2832' },
} as const;

/** The edge of tile (x, y) as two ground points, from its left end on screen. */
function edgeLine(x: number, y: number, e: TileEdge): [Pt, Pt] {
  if (e === '-y') return [groundPoint(x, y), groundPoint(x + 1, y)];
  if (e === '+y') return [groundPoint(x, y + 1), groundPoint(x + 1, y + 1)];
  if (e === '-x') return [groundPoint(x, y + 1), groundPoint(x, y)];
  return [groundPoint(x + 1, y + 1), groundPoint(x + 1, y)];
}

const nudge = ([a, b]: [Pt, Pt], dy: number): [Pt, Pt] => [[a[0], a[1] + dy], [b[0], b[1] + dy]];

/**
 * A concrete edging along every paved edge that meets the lawn (FRONT-03), so the apron, forecourt,
 * shelter pad and garden paths end in a laid kerb, not a raw cut into the grass: two rows of pale
 * top over a seam on back edges; on edges facing us a shaded face under a row of top and the seam.
 */
function drawLawnEdging(ctx: CanvasRenderingContext2D, tiles: readonly (readonly [number, number])[], night: boolean): void {
  const c = night ? EDGING.night : EDGING.day;
  for (const [x, y] of tiles) {
    for (const e of lawnEdges(x, y)) {
      const line = edgeLine(x, y, e);
      const back = e === '-x' || e === '-y';
      const rows: readonly (readonly [number, string])[] = back ? [[0, c.top], [1, c.top], [2, c.seam]] : [[0, c.face], [-1, c.top], [-2, c.seam]];
      for (const [dy, colour] of rows) pixelEdge(ctx, ...nudge(line, dy), colour);
    }
  }
}

/** Buff blister paving on the dropped kerbs at the crossing, and the yellow of the bus bay (their own night colours: the night re-key only knows the tiles). */
const TACTILE_PAINT = { day: { slab: '#d8c39a', blister: '#ae9363' }, night: { slab: '#4b4436', blister: '#383128' } } as const;
const BAY_PAINT = { day: '#e3bd45', night: '#4f4936' } as const;

/**
 * Dropped kerbs at both ends of the crossing (FRONT-15): the kerb laid flush in buff blister paving,
 * a grid of raised dots a blind walker feels underfoot where the pavement meets the road.
 */
function drawTactile(ctx: CanvasRenderingContext2D, night: boolean): void {
  const c = night ? TACTILE_PAINT.night : TACTILE_PAINT.day;
  for (const [x, y] of TACTILE) {
    pixelPoly(ctx, [groundPoint(x, y), groundPoint(x + 1, y), groundPoint(x + 1, y + 1), groundPoint(x, y + 1)], c.slab);
    ctx.fillStyle = c.blister;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const [px, py] = groundPoint(x + 0.2 + i * 0.3, y + 0.2 + j * 0.3);
        ctx.fillRect(Math.round(px), Math.round(py), 2, 1);
      }
    }
  }
}

/** A 2 px paint line between two tile points on the ground. */
function paintLine(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number): void {
  const [sx, sy] = groundPoint(ax, ay);
  const [ex, ey] = groundPoint(bx, by);
  const n = Math.max(Math.abs(ex - sx), Math.abs(ey - sy));
  for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(sx + ((ex - sx) * i) / n), Math.round(sy + ((ey - sy) * i) / n), 1, 2);
}

/** The bus bay (FRONT-15): a yellow box along the near kerb where the bus stops, tapered at both ends. */
function drawBusBay(ctx: CanvasRenderingContext2D, night: boolean): void {
  const [y0, y1] = [ROAD.from + 0.1, ROAD.from + 2.8];
  ctx.fillStyle = night ? BAY_PAINT.night : BAY_PAINT.day;
  paintLine(ctx, BUS_BAY.from + 1.5, y1, BUS_BAY.to - 1.5, y1);
  paintLine(ctx, BUS_BAY.from, y0, BUS_BAY.from + 1.5, y1);
  paintLine(ctx, BUS_BAY.to, y0, BUS_BAY.to - 1.5, y1);
}

/** Every outdoor ground tile on the canvas, with what lies on it in this weather and season. */
export function drawGround(ctx: CanvasRenderingContext2D, weather: GroundWeather): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, HORIZON, ISO_W, ISO_H - HORIZON);
  ctx.clip();
  const tiles: [number, number][] = [];
  for (let y = -REACH; y < GROUND_ROWS + REACH; y++) {
    for (let x = -GROUND_LEFT - REACH; x < FRAME.cols + REACH; x++) {
      if (insideFloor(x, y) || !onCanvas(x, y)) continue;
      groundTile(ctx, x, y);
      tiles.push([x, y]);
    }
  }
  drawLawnEdging(ctx, tiles, weather.night);
  drawTactile(ctx, weather.night);
  drawBusBay(ctx, weather.night);
  drawLaneLine(ctx);
  drawCrossingPaint(ctx);
  if (weather.snow) drawSnowGround(ctx, tiles, weather.night);
  else if (weather.autumn) drawStrewnLeaves(ctx, tiles, weather.night);
  if (weather.wet > 0) drawWetSheen(ctx, tiles, weather.night);
  if (weather.wet > 0) drawPuddles(ctx, weather.wet, weather.night);
  ctx.restore();
}

/** Whether a falling particle at screen (x, y) would land on the office: its floor or the face of a back wall. */
function overOffice(x: number, y: number): boolean {
  const [tx, ty] = tileAt(x, y);
  if (insideFloor(Math.floor(tx), Math.floor(ty))) return true;
  const [bx, by] = tileAt(x, y + WALL_H);
  return insideFloor(Math.floor(bx), Math.floor(by)) && (by < WALL_ROWS + 1 || bx < 2);
}

/** Rain streaks: a bright head over a fainter tail, leaning with the wind. */
const RAIN = { head: 'rgba(226,236,250,0.85)', tail: 'rgba(190,206,228,0.5)' } as const;
const FLAKE = { near: '#ffffff', far: 'rgba(255,255,255,0.75)', edge: 'rgba(120,132,156,0.45)' } as const;

function drawRain(ctx: CanvasRenderingContext2D, now: number, count: number): void {
  drawFalling(now, count, 0.36, (x, y, i) => {
    const long = i % 3 !== 0;
    ctx.fillStyle = RAIN.tail;
    ctx.fillRect(x + 1, y - (long ? 6 : 4), 1, long ? 4 : 3);
    ctx.fillStyle = RAIN.head;
    ctx.fillRect(x, y - 2, 1, 3);
  });
  drawSplashes(ctx, now, Math.round(count / 8));
}

/** Little crowns of water where drops hit the ground, each a few frames long. */
function drawSplashes(ctx: CanvasRenderingContext2D, now: number, count: number): void {
  ctx.fillStyle = RAIN.head;
  for (let i = 0; i < count; i++) {
    const [x, y] = fallingPoint(i + 300, 0, 0, ISO_W, ISO_H - HORIZON);
    const phase = Math.floor(now / 90 + i * 7) % 6;
    const gy = y + HORIZON;
    if (phase > 1 || overOffice(x, gy)) continue;
    if (phase === 0) ctx.fillRect(x, gy, 1, 1);
    else {
      ctx.fillRect(x - 1, gy - 1, 1, 1);
      ctx.fillRect(x + 1, gy - 1, 1, 1);
    }
  }
}

/** Snow in two layers: big near flakes with a faint grey rim (so they show over the snowfield) and small far ones. */
function drawSnowfall(ctx: CanvasRenderingContext2D, now: number, count: number): void {
  drawFalling(now, count, 0.045, (x, y, i) => {
    if (i % 3 === 0) {
      ctx.fillStyle = FLAKE.far;
      ctx.fillRect(x, y, 1, 1);
      return;
    }
    ctx.fillStyle = FLAKE.edge;
    ctx.fillRect(x - 1, y, 1, 2);
    ctx.fillRect(x, y + 2, 2, 1);
    ctx.fillStyle = FLAKE.near;
    ctx.fillRect(x, y, 2, 2);
  });
}

/** Rain, snow, or (in autumn, on dry days) a few leaves drifting down; never inside the open-roofed office. */
export function drawPrecipitation(ctx: CanvasRenderingContext2D, weather: Weather, now: number, autumn: boolean, grade?: Pick<SceneGrade, 'drops' | 'flakes'>): void {
  if (weather === 'rain') drawRain(ctx, now, grade?.drops ?? 240);
  else if (weather === 'snow') drawSnowfall(ctx, now, grade?.flakes ?? 340);
  else if (autumn) {
    drawFalling(now, 14, 0.03, (x, y, i) => {
      ctx.fillStyle = LEAF_FALL[i % LEAF_FALL.length]!;
      ctx.fillRect(x, y, Math.floor(now / 300 + i) % 2 === 0 ? 2 : 1, 1);
    });
  }
}

const LEAF_FALL = ['#d9822b', '#c25a2a', '#e0a840'] as const;

function drawFalling(now: number, count: number, speed: number, dot: (x: number, y: number, i: number) => void): void {
  for (let i = 0; i < count; i++) {
    const [x, y] = fallingPoint(i, now, speed, ISO_W, ISO_H);
    if (overOffice(x, y)) continue;
    dot(x, y, i);
  }
}
