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
 * gradient), stars and a purple city glow at night, a crisp pixel sun or moon, the skyline, and a
 * hard horizon line where the ground starts.
 */

const BANDS = 9;
const STAR = '#c9cff5';
const STAR_DIM = '#7d83b8';
const MOON = { body: '#eef0ff', rim: '#c9cff5', crater: '#d9ddf7', halo: '#6a70b8' } as const;
const SUN = { body: '#fff2c2', core: '#fffbe6', halo: '#ffe08a' } as const;
/** Ground fill under the far skyline (the lawn tiles cover the rest). */
const FAR_GROUND = { day: '#5a9a52', night: '#1e2b36' } as const;
const HORIZON_LINE = { day: '#467c41', night: '#141c26' } as const;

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

function drawStars(ctx: CanvasRenderingContext2D): void {
  for (let i = 0; i < 90; i++) {
    const h = hashString(`star${i}`);
    const x = h % ISO_W;
    const y = (h >>> 11) % Math.round(HORIZON * 0.7);
    const bright = h % 7 === 0;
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

function drawMoon(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.fillStyle = MOON.halo;
  ctx.globalAlpha = 0.3;
  fillEllipse(ctx, x, y, 11.5, 11.5, false, 0.7);
  ctx.globalAlpha = 0.18;
  fillEllipse(ctx, x, y, 15.5, 15.5, true, 0.75);
  ctx.restore();
  ctx.fillStyle = MOON.rim;
  fillDisc(ctx, x, y, 6);
  ctx.fillStyle = MOON.body;
  fillDisc(ctx, x - 1, y - 1, 5);
  ctx.fillStyle = MOON.crater;
  ctx.fillRect(x - 3, y - 2, 2, 2);
  ctx.fillRect(x + 1, y + 1, 2, 1);
  ctx.fillRect(x - 1, y + 3, 1, 1);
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
  const y = Math.round(HORIZON - 26 - Math.sin(frac * Math.PI) * 96);
  if (day) drawSun(ctx, x, y);
  else drawMoon(ctx, x, y);
}

function drawSkyline(ctx: CanvasRenderingContext2D, night: boolean): void {
  for (const [name, base, shift] of [['iso-skyline-far', HORIZON - 8, 0], ['iso-skyline-near', HORIZON + 2, 100]] as const) {
    if (!hasSprite(name)) continue;
    for (let x = -shift, i = 0; x < ISO_W; x += 200, i++) {
      const variant = i % 2 === 1 && hasSprite(`${name}-b`) ? `${name}-b` : name;
      drawSprite(ctx, variant, x, base, { frame: night ? 1 : 0 });
    }
  }
}

/** The sky's top band colour: the stage above the scene is filled with it, so the sky runs on seamlessly. */
export const skyTopAt = (hour: number): string => skyColoursAt(hour).top;

/** Sky, sun or moon, stars, skyline and a hard horizon. Fills the whole canvas (the ground tiles go over the lower part). */
export function drawSkyB(ctx: CanvasRenderingContext2D, hour: number): void {
  const night = isNight(hour);
  paintBands(ctx, hour);
  if (night) drawStars(ctx);
  drawSunMoon(ctx, hour);
  ctx.fillStyle = night ? FAR_GROUND.night : FAR_GROUND.day;
  ctx.fillRect(0, HORIZON, ISO_W, ISO_H - HORIZON);
  drawSkyline(ctx, night);
  ctx.fillStyle = night ? HORIZON_LINE.night : HORIZON_LINE.day;
  ctx.fillRect(0, HORIZON + 2, ISO_W, 1);
}
