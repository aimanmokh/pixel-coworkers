import { insideFloor } from '../core/building';
import { COLS, ROWS } from '../core/office';
import { drawSprite, hasSprite } from './atlas';
import { hashString } from './person';
import { isNight } from './world';
import { diamond, GROUND_LEFT, GROUND_ROWS, groundPoint, HALF_H, HALF_W, ISO_W, ISO_H, tileAt, type Item } from './iso-proj';
import { HORIZON } from './iso-atmosphere';
import { cloudPlace, fallingPoint, type Weather } from './weather';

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

type Ground = 'grass' | 'sidewalk' | 'kerb' | 'road' | 'road-line';

/**
 * The street to scale (1 tile = 0.5 m): a 2 m pavement, the kerb, a 6.5 m road of two 3.25 m lanes
 * with a dashed centre line, and the far pavement.
 */
function groundKind(y: number): Ground {
  if (y <= ROWS + 2) return y >= FRONT ? 'sidewalk' : 'grass';
  if (y === ROWS + 3) return 'kerb';
  if (y === ROWS + 10) return 'road-line';
  if (y <= ROWS + 16) return 'road';
  return y <= ROWS + 19 ? 'sidewalk' : 'grass';
}

const GROUND_FALLBACK: Readonly<Record<Ground, string>> = {
  grass: '#6f9a5c',
  sidewalk: '#b9b3a8',
  kerb: '#8f8a80',
  road: '#4a4a52',
  'road-line': '#4a4a52',
};

function underBuilding(x: number, y: number): boolean {
  return insideFloor(x, y);
}

/** Ground tiles reach past the street in every direction, so the scene has no dead edge. */
const REACH = 48;

/** Whether ground tile (x, y) shows on the canvas, below the horizon. */
function onCanvas(x: number, y: number): boolean {
  const [gx, gy] = groundPoint(x, y);
  return gx > -HALF_W && gx < ISO_W + HALF_W && gy + 2 * HALF_H > HORIZON && gy < ISO_H;
}

export function drawGround(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, HORIZON, ISO_W, ISO_H - HORIZON);
  ctx.clip();
  for (let y = -REACH; y < GROUND_ROWS + REACH; y++) {
    for (let x = -GROUND_LEFT - REACH; x < COLS + REACH; x++) {
      if (underBuilding(x, y) || !onCanvas(x, y)) continue;
      const kind = groundKind(y);
      const [gx, gy] = groundPoint(x, y);
      const sprite = `iso-${kind}`;
      const variant = hashString(`${x},${y}`) % 7 === 0 ? 1 : 0;
      if (hasSprite(sprite) && drawSprite(ctx, sprite, gx, gy, { frame: variant })) continue;
      diamond(ctx, gx, gy, GROUND_FALLBACK[kind]);
      if (kind === 'road-line' && x % 2 === 0) {
        ctx.fillStyle = '#e8e2c8';
        ctx.fillRect(gx - 4, gy + 14, 8, 1);
      }
    }
  }
  ctx.restore();
}


export const STREET_LAMPS: readonly (readonly [number, number])[] = [[3, ROWS + 2], [14, ROWS + 2], [27, ROWS + 2], [37, ROWS + 2]];
const TREES: readonly (readonly [number, number])[] = [[-2, ROWS], [RIGHT + 2, 15], [RIGHT + 1, 10], [RIGHT + 3, 21], [-3, 12]];
const BUSHES: readonly (readonly [number, number])[] = [[RIGHT, 12], [RIGHT + 2, 11], [RIGHT + 1, 19], [-1, 15]];

function spriteItem(name: string, x: number, y: number, opts: { frame?: number; t?: number }, fallback?: (ctx: CanvasRenderingContext2D) => void): Item {
  return {
    depth: x + y,
    draw: (ctx) => {
      const [gx, gy] = groundPoint(x, y);
      if (hasSprite(name) && drawSprite(ctx, name, gx, gy, opts)) return;
      fallback?.(ctx);
    },
  };
}

/** Lamps, trees, the bus stop and the ground-storey half of the lift shaft. */
export function outsideItems(night: boolean, t: number): Item[] {
  const lamp = (x: number, y: number): Item =>
    spriteItem('iso-streetlamp', x, y, { frame: night ? 1 : 0 }, (ctx) => {
      const [gx, gy] = groundPoint(x + 0.5, y + 0.5);
      ctx.fillStyle = '#3b3946';
      ctx.fillRect(gx - 1, gy - 44, 2, 44);
      ctx.fillStyle = night ? '#ffe9a8' : '#cfd3dc';
      ctx.fillRect(gx - 3, gy - 47, 6, 3);
    });
  const tree = (x: number, y: number): Item =>
    spriteItem(treeVariant(x, y), x, y, { t }, (ctx) => {
      const [gx, gy] = groundPoint(x + 0.5, y + 0.5);
      ctx.fillStyle = '#5b4030';
      ctx.fillRect(gx - 1, gy - 14, 3, 14);
      ctx.fillStyle = '#3f8f55';
      ctx.beginPath();
      ctx.arc(gx, gy - 24, 11, 0, Math.PI * 2);
      ctx.fill();
    });
  return [
    ...STREET_LAMPS.map(([x, y]) => lamp(x, y)),
    ...TREES.map(([x, y]) => tree(x, y)),
    ...BUSHES.map(([x, y]) => spriteItem('iso-bush-flower', x, y, { frame: Math.abs(x * 7 + y) % 3 })),
    bigItem('iso-bus-stop', 18, ROWS - 1, 6, 3),
    ...STREET_PROPS.map(([name, x, y, frame]) => spriteItem(name, x, y, { frame })),
  ];
}

/** Street furniture on the pavement: bins by the kerb. */
const STREET_PROPS: readonly (readonly [string, number, number, number])[] = [
  ['iso-bin-street', 8, ROWS + 2, 0],
  ['iso-bin-street', 31, ROWS + 2, 0],
];

/** A piece of street furniture bigger than one tile, sorted by its far corner. */
function bigItem(name: string, x: number, y: number, w: number, h: number): Item {
  return { depth: x + w + y + h - 2, draw: (ctx) => void (hasSprite(name) && drawSprite(ctx, name, ...groundPoint(x, y))) };
}

/** Trees vary by spot, and follow the season: blossom in spring, bare in winter (northern hemisphere). */
function treeVariant(x: number, y: number): string {
  const month = new Date().getMonth();
  if ((month === 11 || month <= 1) && hasSprite('iso-tree-bare') && (x + y) % 3 === 0) return 'iso-tree-bare';
  if (month >= 2 && month <= 4 && hasSprite('iso-tree-blossom') && (x + y) % 2 === 0) return 'iso-tree-blossom';
  return (x + y) % 2 === 1 && hasSprite('iso-tree-b') ? 'iso-tree-b' : 'iso-tree';
}

/** Warm light pools under the street lamps and from the lit facade, drawn over the night tint. */
export function drawNightGlow(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y] of STREET_LAMPS) {
    const [gx, gy] = groundPoint(x + 0.5, y + 0.5);
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, 34);
    g.addColorStop(0, 'rgba(255,214,140,0.35)');
    g.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = g;
    ctx.fillRect(gx - 34, gy - 34, 68, 68);
  }
  ctx.restore();
  for (const [x, y] of STREET_LAMPS) {
    const [gx, gy] = groundPoint(x, y);
    if (hasSprite('iso-streetlamp')) drawSprite(ctx, 'iso-streetlamp', gx, gy, { frame: 1, alpha: 0.6 });
  }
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
