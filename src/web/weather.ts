import { sceneWeather, sceneWetness } from './scene-clock';
import { hash, type Weather } from './weather-roll';

/**
 * Weather outside the office: the roll by date lives in weather-roll.ts, what the scene shows now
 * (URL, Scene settings, else the date) in scene-clock.ts. This file draws it: rain, snow, clouds.
 */

export { weatherFor, type Weather } from './weather-roll';
export { forcedWeather } from './preview';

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

/** The weather the scene shows now (scene-clock.ts). */
export function weatherNow(): Weather {
  return sceneWeather();
}

/** Puddles: 1 while raining, 0.6 for a scene hour after, 0 when dry (scene-clock.ts; an old caller's date is ignored). */
export function wetness(_at?: Date): number {
  return sceneWetness();
}
