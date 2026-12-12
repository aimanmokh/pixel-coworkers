/** `?hour=21.5` previews the office at that time of day (0 to just under 24), like `?weather=`. */
export function forcedHour(search: string): number | null {
  const raw = new URLSearchParams(search).get('hour');
  if (raw === null || !/^\d{1,2}(\.\d+)?$/.test(raw)) return null;
  const h = Number(raw);
  return h >= 0 && h < 24 ? h : null;
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

/** `?day=sat` previews a day of the week (0 = Sunday ... 6 = Saturday): weekends on the street feel different. */
export function forcedWeekday(search: string): number | null {
  const raw = new URLSearchParams(search).get('day')?.slice(0, 3).toLowerCase();
  const i = raw ? DAYS.indexOf(raw as (typeof DAYS)[number]) : -1;
  return i >= 0 ? i : null;
}

/** `?weather=rain` (or clear, cloudy, snow) previews the weather without waiting for it. */
export function forcedWeather(search: string): 'clear' | 'cloudy' | 'rain' | 'snow' | null {
  const w = new URLSearchParams(search).get('weather');
  return w === 'clear' || w === 'cloudy' || w === 'rain' || w === 'snow' ? w : null;
}

/** `?month=10` previews a calendar month (1 = January ... 12 = December), returned 0-based like Date.getMonth(). */
export function forcedMonth(search: string): number | null {
  const raw = new URLSearchParams(search).get('month');
  if (raw === null || !/^\d{1,2}$/.test(raw)) return null;
  const m = Number(raw);
  return m >= 1 && m <= 12 ? m - 1 : null;
}
