import { insideFloor } from '../core/building';
import { COLS, WALL_ROWS } from '../core/office';
import { drawSprite, hasSprite } from './atlas';
import { hashString } from './person';
import { diamond, GROUND_LEFT, GROUND_ROWS, groundPoint, HALF_H, HALF_W, ISO_H, ISO_W, tileAt, WALL_H } from './iso-proj';
import { HORIZON } from './iso-atmosphere';
import { fallingPoint, type Weather } from './weather';
import { CENTRE_LINE_Y, CROSSING, groundKind, ROAD, ZIGZAGS, type GroundKind } from './street-layout';
import { ROAD_PAINT } from './ground-palette';
import { drawPuddles, drawSnowGround, drawStrewnLeaves, type GroundWeather } from './ground-weather';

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

/** One tile in n shows the kind's variant frame (daisies, a cracked slab, a manhole cover). */
const VARIANT_EVERY: Readonly<Record<GroundKind, number>> = { grass: 7, sidewalk: 7, paving: 9, road: 23, kerb: Infinity, 'kerb-far': Infinity, crossing: Infinity };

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
  for (let x = -GROUND_LEFT - REACH; x < COLS + REACH; x += 4) {
    if (x + 2 > CROSSING.from - 1 && x < CROSSING.to + 2) continue;
    const [ax, ay] = groundPoint(x, CENTRE_LINE_Y);
    for (let i = 0; i < 2 * 16; i++) ctx.fillRect(Math.round(ax) + i, Math.round(ay) + Math.floor(i / 2), 1, 2);
  }
}

/** Zig-zag kerb markings (one 1 m zig per tile) and the give-way line across the road before the crossing. */
function drawCrossingPaint(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = ROAD_PAINT.day;
  for (const y of [ROAD.from + 0.2, ROAD.to + 0.8]) {
    for (const [from, to] of ZIGZAGS) {
      for (let x = from; x < to; x++) {
        const [ax, ay] = groundPoint(x, y);
        const [bx, by] = groundPoint(x + 0.5, y + (y < CENTRE_LINE_Y ? 0.3 : -0.3));
        const [cx, cy] = groundPoint(x + 1, y);
        line(ctx, ax, ay, bx, by);
        line(ctx, bx, by, cx, cy);
      }
    }
  }
  for (let y = ROAD.from; y <= ROAD.to; y += 0.5) {
    const [ax, ay] = groundPoint(CROSSING.from - 0.6, y);
    ctx.fillRect(Math.round(ax) - 2, Math.round(ay), 4, 1);
  }
}

/** A line 1 px wide and 2 px tall (like the lane line) between two screen points, whole pixels. */
function line(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number): void {
  const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(ax + ((bx - ax) * i) / n), Math.round(ay + ((by - ay) * i) / n), 1, 2);
}

/** Every outdoor ground tile on the canvas, with what lies on it in this weather and season. */
export function drawGround(ctx: CanvasRenderingContext2D, weather: GroundWeather): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, HORIZON, ISO_W, ISO_H - HORIZON);
  ctx.clip();
  const tiles: [number, number][] = [];
  for (let y = -REACH; y < GROUND_ROWS + REACH; y++) {
    for (let x = -GROUND_LEFT - REACH; x < COLS + REACH; x++) {
      if (insideFloor(x, y) || !onCanvas(x, y)) continue;
      groundTile(ctx, x, y);
      tiles.push([x, y]);
    }
  }
  drawLaneLine(ctx);
  drawCrossingPaint(ctx);
  if (weather.snow) drawSnowGround(ctx, tiles, weather.night);
  else if (weather.autumn) drawStrewnLeaves(ctx, tiles, weather.night);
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

/** Rain, snow, or (in autumn, on dry days) a few leaves drifting down; never inside the open-roofed office. */
export function drawPrecipitation(ctx: CanvasRenderingContext2D, weather: Weather, now: number, autumn: boolean): void {
  if (weather === 'rain') {
    ctx.fillStyle = 'rgba(200,220,240,0.55)';
    drawFalling(now, 110, 0.32, (x, y) => ctx.fillRect(x, y, 1, 5));
  } else if (weather === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    drawFalling(now, 70, 0.05, (x, y) => ctx.fillRect(x, y, 2, 2));
  } else if (autumn) {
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
