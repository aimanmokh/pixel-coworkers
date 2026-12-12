/**
 * Weather outside the office, worked out from the date and the time of day (three-hour blocks), so
 * it is the same for everyone at the same moment and needs no network. Mostly clear; sometimes
 * cloudy; now and then rain; snow only in winter. It never reflects how the work is going.
 */

export type Weather = 'clear' | 'cloudy' | 'rain' | 'snow';

function hash(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 2654435761) >>> 0;
  h ^= h >>> 15;
  return Math.imul(h, 2246822519) >>> 0;
}

export function weatherFor(d: Date): Weather {
  const block = Math.floor(d.getHours() / 3);
  const day = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86_400_000);
  const roll = hash(day * 8 + block) % 100;
  const winter = d.getMonth() === 11 || d.getMonth() <= 1;
  if (roll < 70) return 'clear';
  if (roll < 90) return 'cloudy';
  if (roll < 98) return 'rain';
  return winter ? 'snow' : 'rain';
}

/** `?weather=rain` (or clear, cloudy, snow) previews the weather; null when not forced. */
export function forcedWeather(search: string): Weather | null {
  const w = new URLSearchParams(search).get('weather');
  return w === 'clear' || w === 'cloudy' || w === 'rain' || w === 'snow' ? w : null;
}

/** Fixed per-particle seeds, hashed once instead of every frame. */
const SEEDS: readonly number[] = Array.from({ length: 512 }, (_, i) => hash(i + 1));

const mod = (n: number, m: number): number => ((n % m) + m) % m;

/** Where falling particle `i` is at time `now`, always inside a w×h screen. */
export function fallingPoint(i: number, now: number, speed: number, w: number, h: number): [number, number] {
  const seed = SEEDS[i % SEEDS.length] ?? 0;
  const sway = speed < 0.1 ? Math.sin(now / 900 + i) * 6 : 0;
  return [mod(Math.round((seed % w) + sway), w), mod(Math.round((seed >>> 9) + now * speed), h)];
}

/** Clouds float in this band above the horizon (px): low enough to be in frame at fit, clear of the skyline tops. */
export const CLOUD_BAND = { above: 86, below: 58 } as const;

/** Where cloud `i` is: x drifts across a band wider than the screen, y sits in the visible sky above the skyline. */
export function cloudPlace(i: number, now: number, w: number, skyHeight: number): { x: number; y: number; width: number } {
  const seed = SEEDS[(i + 64) % SEEDS.length] ?? 0;
  const drift = now * 0.006 * (0.6 + (i % 3) * 0.2);
  const band = CLOUD_BAND.above - CLOUD_BAND.below;
  return { x: mod((seed % w) + drift, w + 160) - 120, y: skyHeight - CLOUD_BAND.above + ((seed >>> 7) % band), width: 50 + (seed % 50) };
}

/** `?weather=rain` (or clear, cloudy, snow) previews the weather without waiting for it. */
const FORCED: Weather | null = (() => {
  if (typeof location === 'undefined') return null;
  const w = new URLSearchParams(location.search).get('weather');
  return w === 'clear' || w === 'cloudy' || w === 'rain' || w === 'snow' ? w : null;
})();

/** The weather shown now (the preview if one is forced). */
export function weatherNow(d = new Date()): Weather {
  return FORCED ?? weatherFor(d);
}

/** Puddles stay for an hour after rain stops: 1 while raining, 0.6 while drying, 0 when dry. */
export function wetness(d = new Date()): number {
  if (weatherNow(d) === 'rain') return 1;
  return !FORCED && weatherFor(new Date(d.getTime() - 3_600_000)) === 'rain' ? 0.6 : 0;
}
