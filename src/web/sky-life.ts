import { HORIZON } from './iso-atmosphere';
import { ISO_W } from './iso-proj';
import { STAR_COUNT, starAt } from './iso-sky';
import { cloudPlace, type Weather } from './weather';
import { isNight } from './world';

/**
 * What moves in the sky, drawn each frame over the cached backdrop and before the building, so the
 * office and the trees always stand in front of it: twinkling stars, clouds (dimmed at night),
 * birds crossing at dawn and dusk, and now and then a shooting star when an agent finishes a turn.
 */

const STAR = '#c9cff5';
const STAR_DIM = '#7d83b8';
const SHOOT_MS = 900;
const SHOOT_GAP_MS = 20_000;

interface CloudColours {
  readonly body: string;
  readonly under: string;
}

const DAY_CLOUDS: Readonly<Record<Weather, CloudColours>> = {
  clear: { body: '#f4f6fa', under: '#d9e0ea' },
  cloudy: { body: '#f4f6fa', under: '#d9e0ea' },
  /** Heavy rain cloud: darker than the overcast behind it, with a slate underside. */
  rain: { body: '#8d95a3', under: '#747c8b' },
  /** Snow cloud: pale, a little lighter than the overcast, with a cool grey belly. */
  snow: { body: '#e6e9ee', under: '#c3c9d3' },
};

/** Cloud colours: white by day, heavy grey in rain, pale in snow, slate at night (never glowing white in the dark). */
export function cloudColours(weather: Weather, night: boolean): CloudColours {
  if (night) return weather === 'rain' || weather === 'snow' ? { body: '#2c3048', under: '#23263a' } : { body: '#3a3e60', under: '#2e3150' };
  return DAY_CLOUDS[weather];
}

let shootingFrom = -Infinity;

/** An agent finished a turn: at night a shooting star may cross the sky (at most one every 20 s). */
export function launchShootingStar(now: number): void {
  if (now - shootingFrom > SHOOT_GAP_MS) shootingFrom = now;
}

/** Whether star `i` is in its bright beat at `now` (about one star in five twinkles, each on its own beat). */
export function twinkleOn(i: number, now: number): boolean | null {
  const { hash } = starAt(i);
  if (hash % 5 !== 1) return null;
  return Math.floor((now + (hash % 997) * 7) / (700 + (hash % 5) * 120)) % 3 !== 0;
}

function drawTwinkles(ctx: CanvasRenderingContext2D, now: number): void {
  for (let i = 0; i < STAR_COUNT; i++) {
    const on = twinkleOn(i, now);
    if (on === null) continue;
    const { x, y } = starAt(i);
    ctx.fillStyle = on ? STAR : STAR_DIM;
    ctx.fillRect(x, y, 1, 1);
  }
}

function drawClouds(ctx: CanvasRenderingContext2D, weather: Weather, night: boolean, now: number): void {
  if (weather === 'clear') return;
  const { body, under } = cloudColours(weather, night);
  const count = weather === 'cloudy' ? 4 : 8;
  for (let i = 0; i < count; i++) {
    const { x: fx, y, width: w } = cloudPlace(i, now, ISO_W, HORIZON);
    const x = Math.round(fx);
    ctx.fillStyle = body;
    ctx.fillRect(x + 18, y - 10, w - 40, 4);
    ctx.fillRect(x + 8, y - 6, w - 20, 6);
    ctx.fillRect(x, y, w, 6);
    ctx.fillStyle = under;
    ctx.fillRect(x + 2, y + 6, w - 4, 2);
  }
}

/** Birds fly at dawn (6.3 to 8.6 h) and dusk (17.4 to 19.2 h). */
export function birdHour(hour: number): boolean {
  return (hour >= 6.3 && hour < 8.6) || (hour >= 17.4 && hour < 19.2);
}

const FLOCK = [[0, 0], [-7, -3], [-7, 3], [-14, -6], [-14, 6], [-21, -8]] as const;
const FLOCK_CYCLE_MS = 46_000;
const FLOCK_CROSS_MS = 26_000;

function drawBirds(ctx: CanvasRenderingContext2D, hour: number, now: number): void {
  if (!birdHour(hour)) return;
  const pass = Math.floor(now / FLOCK_CYCLE_MS);
  const t = (now % FLOCK_CYCLE_MS) / FLOCK_CROSS_MS;
  if (t > 1) return;
  const leftward = pass % 2 === 0;
  const x0 = leftward ? ISO_W + 40 - t * (ISO_W + 80) : -40 + t * (ISO_W + 80);
  const y0 = HORIZON - 70 + (pass % 3) * 6 + Math.round(Math.sin(t * 9) * 2);
  ctx.fillStyle = '#2a2233';
  FLOCK.forEach(([dx, dy], k) => {
    const x = Math.round(x0 + (leftward ? -dx : dx));
    const y = y0 + dy;
    const up = Math.floor(now / 160 + k) % 2 === 0;
    ctx.fillRect(x, y, 1, 1);
    ctx.fillRect(x - 1, y + (up ? -1 : 0), 1, 1);
    ctx.fillRect(x + 1, y + (up ? -1 : 0), 1, 1);
  });
}

function drawShootingStar(ctx: CanvasRenderingContext2D, now: number): void {
  const t = (now - shootingFrom) / SHOOT_MS;
  if (t < 0 || t > 1) return;
  const x0 = ISO_W * 0.7 - t * 140;
  const y0 = 34 + t * 36;
  for (let k = 0; k < 8; k++) {
    ctx.globalAlpha = (1 - k / 8) * (1 - t * 0.6);
    ctx.fillStyle = k === 0 ? '#ffffff' : STAR;
    ctx.fillRect(Math.round(x0 + k * 3), Math.round(y0 - (k * 3 * 36) / 140), k === 0 ? 2 : 1, 1);
  }
  ctx.globalAlpha = 1;
}

/** Everything that moves in the sky this frame. */
export function drawSkyLife(ctx: CanvasRenderingContext2D, hour: number, now: number, weather: Weather): void {
  const night = isNight(hour);
  if (night && weather === 'clear') drawTwinkles(ctx, now);
  if (night && weather !== 'rain' && weather !== 'snow') drawShootingStar(ctx, now);
  if (!night && weather !== 'rain') drawBirds(ctx, hour, now);
  drawClouds(ctx, weather, night, now);
}
