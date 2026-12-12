import { insideFloor } from '../core/building';
import { COLS, ROWS } from '../core/office';
import { drawSprite, hasSprite } from './atlas';
import { hashString } from './person';
import { isNight } from './world';
import { diamond, GROUND_LEFT, GROUND_ROWS, groundPoint, HALF_H, HALF_W, ISO_W, ISO_H, tileAt } from './iso-proj';
import { HORIZON } from './iso-atmosphere';
import { cloudPlace, fallingPoint, type Weather } from './weather';
import { CENTRE_LINE_Y, CROSSING, groundKind, type GroundKind } from './street-layout';

/**
 * Everything outside the office floor: sky and skyline (following the real
 * hour), the street and grass at ground level, the closed ground-floor facade
 * under the office, street lamps, trees and the lower half of the lift shaft.
 */

/** The building's outer edge lines: front face on y = FRONT, right face on x = RIGHT. */
export const FRONT = ROWS - 1;
export const RIGHT = COLS - 1;

type Stop = readonly [hour: number, colour: string];
const SKY_TOP: readonly Stop[] = [
  [0, '#0c1030'], [5, '#141a3a'], [6.5, '#4b3f78'], [8, '#5aa6d8'], [17, '#5aa6d8'], [18.5, '#d9725a'], [19.5, '#3a2f60'], [21, '#0c1030'], [24, '#0c1030'],
];
const SKY_LOW: readonly Stop[] = [
  [0, '#1c2448'], [5, '#24305a'], [6.5, '#f2a76e'], [8, '#bfe3f4'], [17, '#bfe3f4'], [18.5, '#f6c27a'], [19.5, '#7a4f6e'], [21, '#1c2448'], [24, '#1c2448'],
];

function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number): number => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

function skyAt(stops: readonly Stop[], hour: number): string {
  for (let i = 1; i < stops.length; i++) {
    const [h1, c1] = stops[i]!;
    const [h0, c0] = stops[i - 1]!;
    if (hour <= h1) return mix(c0, c1, (hour - h0) / Math.max(0.001, h1 - h0));
  }
  return stops[stops.length - 1]![1];
}

function drawSunMoon(ctx: CanvasRenderingContext2D, hour: number): void {
  const day = hour >= 6.5 && hour < 19.25;
  const frac = day ? (hour - 6.5) / 12.75 : ((hour + 24 - 19.25) % 24) / 11.25;
  const x = Math.round(ISO_W * 0.15 + frac * ISO_W * 0.7);
  const y = Math.round(HORIZON - 20 - Math.sin(frac * Math.PI) * 110);
  ctx.fillStyle = day ? '#fff2b0' : '#e8ecf6';
  ctx.beginPath();
  ctx.arc(x, y, day ? 7 : 5, 0, Math.PI * 2);
  ctx.fill();
  if (!day) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 40; i++) {
      const h = hashString(`star${i}`);
      ctx.fillRect(h % ISO_W, (h >>> 8) % (HORIZON - 30), 1, 1);
    }
  }
}

function drawSkyline(ctx: CanvasRenderingContext2D, night: boolean): void {
  for (const [name, base, shift] of [['iso-skyline-far', HORIZON - 8, 0], ['iso-skyline-near', HORIZON + 2, 100]] as const) {
    if (!hasSprite(name)) continue;
    for (let x = -shift, i = 0; x < ISO_W; x += 200, i++) {
      const variant = i % 2 === 1 && hasSprite(`${name}-b`) ? `${name}-b` : name;
      drawSprite(ctx, variant, x, base, { frame: night ? 1 : 0 });
    }
  }
  if (hasSprite('iso-skyline-near')) return;
  for (let i = 0; i < 30; i++) {
    const h = hashString(`bldg${i}`);
    const w = 18 + (h % 26);
    const tall = 20 + ((h >>> 5) % 60);
    const x = (i * 41 + (h % 17)) % ISO_W;
    ctx.fillStyle = night ? '#1d2140' : '#8fa3b8';
    ctx.fillRect(x, HORIZON - tall, w, tall);
    if (!night) continue;
    ctx.fillStyle = '#f2c879';
    for (let k = 0; k < 6; k++) {
      const hk = hashString(`win${i}:${k}`);
      ctx.fillRect(x + 3 + (hk % (w - 6)), HORIZON - tall + 4 + ((hk >>> 6) % (tall - 8)), 2, 2);
    }
  }
}

/** The sky colour at the horizon for this hour (the haze over the far ground takes it). */
export const skyLowAt = (hour: number): string => skyAt(SKY_LOW, hour);

/** Sky, sun or moon, skyline and the distant ground. Fills the whole canvas. */
export function drawSky(ctx: CanvasRenderingContext2D, hour: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON);
  g.addColorStop(0, skyAt(SKY_TOP, hour));
  g.addColorStop(1, skyAt(SKY_LOW, hour));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ISO_W, HORIZON);
  drawSunMoon(ctx, hour);
  const night = isNight(hour);
  drawSkyline(ctx, night);
  ctx.fillStyle = night ? '#1f2a2a' : '#7d9a6a';
  ctx.fillRect(0, HORIZON, ISO_W, ISO_H - HORIZON);
}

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
  const variant = kind === 'grass' || kind === 'sidewalk' ? (hashString(`${x},${y}`) % 7 === 0 ? 1 : 0) : 0;
  const sprite = GROUND_SPRITE[kind] === 'iso-paving' && !hasSprite('iso-paving') ? 'iso-sidewalk' : GROUND_SPRITE[kind];
  if (hasSprite(sprite) && drawSprite(ctx, sprite, gx, gy, { frame: variant })) return;
  diamond(ctx, gx, gy, GROUND_FALLBACK[kind]);
}

/** The lane line: a dashed mustard line along the boundary between the two lanes, 2 tiles on, 2 off. */
function drawLaneLine(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#e6c14a';
  for (let x = -GROUND_LEFT - REACH; x < COLS + REACH; x += 4) {
    if (x + 2 > CROSSING.from - 1 && x < CROSSING.to + 2) continue;
    const [ax, ay] = groundPoint(x, CENTRE_LINE_Y);
    for (let i = 0; i < 2 * 16; i++) ctx.fillRect(Math.round(ax) + i, Math.round(ay) + Math.floor(i / 2), 1, 1);
  }
}

export function drawGround(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, HORIZON, ISO_W, ISO_H - HORIZON);
  ctx.clip();
  for (let y = -REACH; y < GROUND_ROWS + REACH; y++) {
    for (let x = -GROUND_LEFT - REACH; x < COLS + REACH; x++) {
      if (insideFloor(x, y) || !onCanvas(x, y)) continue;
      groundTile(ctx, x, y);
    }
  }
  drawLaneLine(ctx);
  ctx.restore();
}

/** Clouds drift across the sky; rain or snow falls outside (never on the open-roofed office itself). */
export function drawWeather(ctx: CanvasRenderingContext2D, weather: Weather, now: number): void {
  if (weather === 'clear') return;
  drawClouds(ctx, weather === 'cloudy' ? 4 : 6, now, weather === 'rain' ? '#c9ced8' : '#f4f6fa');
  if (weather === 'rain') drawFalling(ctx, now, 110, 0.32, (x, y) => {
    ctx.fillStyle = 'rgba(200,220,240,0.55)';
    ctx.fillRect(x, y, 1, 5);
  });
  if (weather === 'snow') drawFalling(ctx, now, 70, 0.05, (x, y) => {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(x, y, 2, 2);
  });
}

function drawClouds(ctx: CanvasRenderingContext2D, count: number, now: number, colour: string): void {
  ctx.fillStyle = colour;
  for (let i = 0; i < count; i++) {
    const { x, y, width: w } = cloudPlace(i, now, ISO_W, HORIZON);
    ctx.globalAlpha = 0.8;
    ctx.fillRect(Math.round(x), y, w, 8);
    ctx.fillRect(Math.round(x) + 8, y - 6, w - 20, 6);
    ctx.fillRect(Math.round(x) + 18, y - 10, w - 40, 4);
  }
  ctx.globalAlpha = 1;
}

/** Particles falling through the scene, skipped where they would land inside the building. */
function drawFalling(ctx: CanvasRenderingContext2D, now: number, count: number, speed: number, dot: (x: number, y: number) => void): void {
  for (let i = 0; i < count; i++) {
    const [x, y] = fallingPoint(i, now, speed, ISO_W, ISO_H);
    if (y > HORIZON) {
      const [tx, ty] = tileAt(x, y);
      if (insideFloor(Math.floor(tx), Math.floor(ty))) continue;
    }
    dot(x, y);
  }
}
