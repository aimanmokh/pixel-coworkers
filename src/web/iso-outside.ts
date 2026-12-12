import { FLOORS, insideOn } from '../core/building';
import { COLS, ROWS, RIGHT_WALL } from '../core/office';
import { drawSprite, hasSprite } from './atlas';
import { hashString } from './person';
import { isNight } from './world';
import { diamond, GROUND_LEFT, GROUND_ROWS, groundPoint, isoPoint, ISO_W, ISO_H, poly, STOREY, type Item } from './iso-proj';

/**
 * Everything outside the office floor: sky and skyline (following the real
 * hour), the street and grass at ground level, the closed ground-floor facade
 * under the office, street lamps, trees and the lower half of the lift shaft.
 */

/** The building's outer edge lines: front face on y = FRONT, right face on x = RIGHT. */
export const FRONT = ROWS - 1;
export const RIGHT = RIGHT_WALL + 1;
const LEFT = 1;
const BACK = 2;
const HORIZON = 150;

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
      ctx.fillRect(h % ISO_W, (h >> 8) % (HORIZON - 30), 1, 1);
    }
  }
}

function drawSkyline(ctx: CanvasRenderingContext2D, night: boolean): void {
  for (const [name, base] of [['iso-skyline-far', HORIZON - 8], ['iso-skyline-near', HORIZON + 2]] as const) {
    if (!hasSprite(name)) continue;
    for (let x = 0; x < ISO_W; x += 200) drawSprite(ctx, name, x, base, { frame: night ? 1 : 0 });
  }
  if (hasSprite('iso-skyline-near')) return;
  for (let i = 0; i < 30; i++) {
    const h = hashString(`bldg${i}`);
    const w = 18 + (h % 26);
    const tall = 20 + ((h >> 5) % 60);
    const x = (i * 41 + (h % 17)) % ISO_W;
    ctx.fillStyle = night ? '#1d2140' : '#8fa3b8';
    ctx.fillRect(x, HORIZON - tall, w, tall);
    if (!night) continue;
    ctx.fillStyle = '#f2c879';
    for (let k = 0; k < 6; k++) {
      const hk = hashString(`win${i}:${k}`);
      ctx.fillRect(x + 3 + (hk % (w - 6)), HORIZON - tall + 4 + ((hk >> 6) % (tall - 8)), 2, 2);
    }
  }
}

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

function groundKind(y: number): Ground {
  if (y <= ROWS + 1) return y >= FRONT ? 'sidewalk' : 'grass';
  if (y === ROWS + 2) return 'kerb';
  return y === ROWS + 3 ? 'road-line' : 'road';
}

const GROUND_FALLBACK: Readonly<Record<Ground, string>> = {
  grass: '#6f9a5c',
  sidewalk: '#b9b3a8',
  kerb: '#8f8a80',
  road: '#4a4a52',
  'road-line': '#4a4a52',
};

function underBuilding(x: number, y: number): boolean {
  return insideOn(0, x, y);
}

export function drawGround(ctx: CanvasRenderingContext2D): void {
  for (let y = 0; y < GROUND_ROWS; y++) {
    for (let x = -GROUND_LEFT; x < COLS; x++) {
      if (underBuilding(x, y)) continue;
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
}


/** A pane on a vertical face: `at(t, h)` maps a position along the face and a height to the screen. */
function pane(ctx: CanvasRenderingContext2D, at: (t: number, h: number) => [number, number], t0: number, t1: number, h0: number, h1: number, fill: string): void {
  poly(ctx, [at(t0, h0), at(t1, h0), at(t1, h1), at(t0, h1)], fill, false);
}

/** A closed storey seen from outside (a floor below the one in view): its front faces follow the footprint, its uncovered roof shows on top. */
export function drawClosedStorey(ctx: CanvasRenderingContext2D, level: number, night: boolean): void {
  const faces: { depth: number; draw: () => void }[] = [];
  for (let y = BACK; y < FRONT; y++) {
    for (let x = LEFT; x < RIGHT; x++) {
      if (!insideOn(level, x, y)) continue;
      if (!insideOn(level, x, y + 1)) faces.push({ depth: x + y + 1, draw: () => facePiece(ctx, level, x, y + 1, 'x', night) });
      if (!insideOn(level, x + 1, y)) faces.push({ depth: x + y + 1, draw: () => facePiece(ctx, level, x + 1, y, 'y', night) });
    }
  }
  faces.sort((p, q) => p.depth - q.depth).forEach((f) => f.draw());
  for (let y = BACK; y < FRONT; y++) {
    for (let x = LEFT; x < RIGHT; x++) {
      if (insideOn(level, x, y) && !insideOn(level + 1, x, y)) diamond(ctx, ...isoPoint(x, y, level + 1), (x + y) % 2 === 0 ? '#c9c2b6' : '#c2bbaf');
    }
  }
}

/** One tile of outer wall, a storey high, with a window, along x (front) or y (right side). */
function facePiece(ctx: CanvasRenderingContext2D, level: number, x: number, y: number, axis: 'x' | 'y', night: boolean): void {
  const at = (t: number, h: number): [number, number] => {
    const [px, py] = axis === 'x' ? isoPoint(x + t, y, level) : isoPoint(x, y + t, level);
    return [px, py - h];
  };
  const entrance = FLOORS[0]!.entrance;
  const door = level === 0 && axis === 'x' && entrance !== undefined && y === entrance.y + 1 && (x === entrance.x || x === entrance.x + 1);
  poly(ctx, [at(0, 0), at(1, 0), at(1, STOREY), at(0, STOREY)], axis === 'x' ? '#efe6d6' : '#ddd0bb');
  pane(ctx, at, 0, 1, STOREY - 9, STOREY, '#8f8170');
  pane(ctx, at, 0, 1, 0, 3, '#bfb09a');
  if (door) {
    pane(ctx, at, 0.05, 0.95, 0, 40, night ? '#f6d48c' : '#3c4a5a');
    return;
  }
  pane(ctx, at, 0.14, 0.86, 12, 46, night ? '#ffe9a8' : '#a8d8ee');
  pane(ctx, at, 0.14, 0.86, 44, 46, '#5f5448');
}

export const STREET_LAMPS: readonly (readonly [number, number])[] = [[3, ROWS + 1], [14, ROWS + 1], [25, ROWS + 1], [35, ROWS + 1]];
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
    spriteItem('iso-tree', x, y, { t }, (ctx) => {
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
    ...BUSHES.map(([x, y]) => spriteItem('iso-bush-flower', x, y, {})),
    spriteItem('iso-bus-stop', 20, ROWS, {}),
  ];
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
}
