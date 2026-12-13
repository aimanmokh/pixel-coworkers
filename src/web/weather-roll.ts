/**
 * The weather by date and time of day (three-hour blocks), so it is the same for everyone at the
 * same moment and needs no network. Mostly clear; sometimes cloudy; now and then rain; snow only in
 * winter. It never reflects how the work is going. Kept apart from weather.ts so the scene clock
 * can roll the weather without importing what reads the clock.
 */

export type Weather = 'clear' | 'cloudy' | 'rain' | 'snow';

export function hash(n: number): number {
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
