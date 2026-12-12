import { drawSprite, hasSprite } from './atlas';
import { HORIZON } from './iso-atmosphere';
import { ISO_H, ISO_W } from './iso-proj';
import { hashString } from './person';
import { bandAt, hexChannels } from './pixel-light';
import { fillDisc, fillEllipse } from './pixel-draw';
import { skyColoursAt, skyRamp } from './sky-colours';
import { isNight } from './world';

/**
 * The sky, full width: flat colour bands with ordered dithering between them (no smooth
 * gradient), stars and a purple city glow at night, a crisp pixel sun or a moon in its real phase,
 * and the skyline. The ground tiles start at HORIZON. Things that move in the sky (twinkles,
 * clouds, birds, a shooting star) are drawn each frame by sky-life.ts.
 */

const BANDS = 9;
const STAR = '#c9cff5';
const STAR_DIM = '#7d83b8';
const MOON = { body: '#eef0ff', rim: '#c9cff5', crater: '#d9ddf7', halo: '#6a70b8' } as const;
const SUN = { body: '#fff2c2', core: '#fffbe6', halo: '#ffe08a' } as const;
/** Ground fill under the far skyline (the lawn tiles cover the rest). */
const FAR_GROUND = { day: '#5a9a52', night: '#1e2b36' } as const;
/** Stars sit in this band (px from the top), clear of the skyline tops (HORIZON - 48). */
export const STAR_BAND = { top: 24, bottom: HORIZON - 54 } as const;
/** The sun's and moon's arc: lowest at HORIZON - ARC.base (behind the skyline), highest ARC.rise above that. */
const ARC = { base: 22, rise: 48 } as const;

function paintBands(ctx: CanvasRenderingContext2D, hour: number): void {
  const ramp = skyRamp(skyColoursAt(hour), BANDS).map(hexChannels);
  const img = ctx.createImageData(ISO_W, HORIZON);
  for (let y = 0; y < HORIZON; y++) {
    const t = y / (HORIZON - 1);
    for (let x = 0; x < ISO_W; x++) {
      const [r, g, b] = ramp[bandAt(t, BANDS, x, y)]!;
      const i = (y * ISO_W + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

/** Star `i`: where it is and whether it is a bright one (with a cross). */
export function starAt(i: number): { x: number; y: number; bright: boolean; hash: number } {
  const h = hashString(`star${i}`);
  return { x: h % ISO_W, y: STAR_BAND.top + ((h >>> 11) % (STAR_BAND.bottom - STAR_BAND.top)), bright: h % 7 === 0, hash: h };
}

export const STAR_COUNT = 90;

function drawStars(ctx: CanvasRenderingContext2D): void {
  for (let i = 0; i < STAR_COUNT; i++) {
    const { x, y, bright, hash: h } = starAt(i);
    ctx.fillStyle = bright || h % 3 === 0 ? STAR : STAR_DIM;
    ctx.fillRect(x, y, 1, 1);
    if (!bright) continue;
    ctx.fillStyle = STAR_DIM;
    ctx.fillRect(x - 1, y, 1, 1);
    ctx.fillRect(x + 1, y, 1, 1);
    ctx.fillRect(x, y - 1, 1, 1);
    ctx.fillRect(x, y + 1, 1, 1);
  }
}

/** A known new moon (2000-01-06 18:14 UTC) and the synodic month, for the moon's phase. */
const NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14);
const SYNODIC_DAYS = 29.530588;

/** The moon's phase on a date: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
export function moonPhase(d: Date): number {
  const days = (d.getTime() - NEW_MOON_MS) / 86_400_000;
  return (((days / SYNODIC_DAYS) % 1) + 1) % 1;
}

/** Whether a point of the moon's disc (nx across, -1..1 of its half-chord) is sunlit at `phase` (lit from the right while waxing). */
export function moonLit(nx: number, phase: number): boolean {
  const k = Math.cos(2 * Math.PI * phase);
  return phase < 0.5 ? nx > k : nx < -k;
}

const MOON_R = 6;
const MOON_DARK = '#3a3f6a';

function drawMoon(ctx: CanvasRenderingContext2D, x: number, y: number, phase: number): void {
  const lit = Math.max(0.15, 0.5 - 0.5 * Math.cos(2 * Math.PI * phase));
  ctx.save();
  ctx.fillStyle = MOON.halo;
  ctx.globalAlpha = 0.3 * lit;
  fillEllipse(ctx, x, y, 11.5, 11.5, false, 0.7);
  ctx.globalAlpha = 0.18 * lit;
  fillEllipse(ctx, x, y, 15.5, 15.5, true, 0.75);
  ctx.restore();
  for (let dy = -MOON_R; dy <= MOON_R; dy++) {
    const half = Math.sqrt(Math.max(0, (MOON_R + 0.5) ** 2 - dy * dy));
    for (let dx = -Math.floor(half); dx < Math.ceil(half); dx++) {
      if (Math.hypot(dx + 0.5, dy) > MOON_R + 0.5) continue;
      const on = moonLit((dx + 0.5) / Math.max(0.5, half), phase);
      const rim = Math.hypot(dx + 0.5, dy) > MOON_R - 0.6;
      ctx.fillStyle = !on ? MOON_DARK : rim ? MOON.rim : MOON.body;
      ctx.fillRect(x + dx, y + dy, 1, 1);
    }
  }
  ctx.fillStyle = MOON.crater;
  for (const [cx, cy, w, h] of [[-3, -2, 2, 2], [1, 1, 2, 1], [-1, 3, 1, 1]] as const) {
    if (moonLit((cx + 0.5) / MOON_R, phase)) ctx.fillRect(x + cx, y + cy, w, h);
  }
}

function drawSun(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.fillStyle = SUN.halo;
  ctx.globalAlpha = 0.35;
  fillEllipse(ctx, x, y, 12.5, 12.5, false, 0.75);
  ctx.globalAlpha = 0.2;
  fillEllipse(ctx, x, y, 16.5, 16.5, true, 0.78);
  ctx.restore();
  ctx.fillStyle = SUN.body;
  fillDisc(ctx, x, y, 8);
  ctx.fillStyle = SUN.core;
  fillDisc(ctx, x - 1, y - 1, 5);
}

/** Sun by day, moon by night, on an arc across the sky. */
function drawSunMoon(ctx: CanvasRenderingContext2D, hour: number): void {
  const day = hour >= 6.5 && hour < 19.25;
  const frac = day ? (hour - 6.5) / 12.75 : ((hour + 24 - 19.25) % 24) / 11.25;
  const x = Math.round(ISO_W * 0.15 + frac * ISO_W * 0.7);
  const y = Math.round(HORIZON - ARC.base - Math.sin(frac * Math.PI) * ARC.rise);
  if (day) drawSun(ctx, x, y);
  else drawMoon(ctx, x, y, moonPhase(new Date()));
}

/** Which strip variant tile `i` of a skyline layer uses: hashed, so the a/b pattern never repeats evenly. */
export function skylineVariant(layer: string, i: number): 0 | 1 {
  return (hashString(`${layer}:${i}`) >>> 3) % 3 === 0 ? 0 : 1;
}

function drawSkyline(ctx: CanvasRenderingContext2D, night: boolean): void {
  for (const [name, base, shift] of [['iso-skyline-far', HORIZON - 8, 60], ['iso-skyline-near', HORIZON + 2, 140]] as const) {
    if (!hasSprite(name)) continue;
    for (let x = -shift, i = 0; x < ISO_W; x += 200, i++) {
      const variant = skylineVariant(name, i) === 1 && hasSprite(`${name}-b`) ? `${name}-b` : name;
      drawSprite(ctx, variant, x, base, { frame: night ? 1 : 0 });
    }
  }
}

/** The sky's top band colour: the stage above the scene is filled with it, so the sky runs on seamlessly. */
export const skyTopAt = (hour: number): string => skyColoursAt(hour).top;

/** Sky, sun or moon, stars and skyline. Fills the whole canvas (the ground tiles go over the lower part). */
export function drawSkyB(ctx: CanvasRenderingContext2D, hour: number): void {
  const night = isNight(hour);
  paintBands(ctx, hour);
  if (night) drawStars(ctx);
  drawSunMoon(ctx, hour);
  ctx.fillStyle = night ? FAR_GROUND.night : FAR_GROUND.day;
  ctx.fillRect(0, HORIZON, ISO_W, ISO_H - HORIZON);
  drawSkyline(ctx, night);
}
