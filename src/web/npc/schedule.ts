import type { Archetype, Weather } from './types';

/**
 * Who is out on the street and how many, by local hour, weekday and weather: morning and evening
 * commuter waves on weekdays, a lunchtime stroll, joggers early and late, few people at night with
 * a night-shift mix, and slower, later, more leisurely weekends. Pure, so it is easy to test.
 */

export type DayKind = 'weekday' | 'weekend';
export const dayKind = (weekday: number): DayKind => (weekday === 0 || weekday === 6 ? 'weekend' : 'weekday');

export const MAX_CIVILIANS = 12;
export const MIN_CIVILIANS = 2;

/** People on the street at each hour (0..23), before weather. */
const CROWD: Readonly<Record<DayKind, readonly number[]>> = {
  //        0  1  2  3  4  5  6  7   8   9  10 11 12  13 14 15 16 17  18  19 20 21 22 23
  weekday: [2, 2, 2, 2, 2, 3, 5, 10, 12, 9, 6, 6, 10, 9, 6, 6, 7, 11, 12, 8, 6, 5, 3, 2],
  weekend: [3, 2, 2, 2, 2, 2, 3, 4, 5, 7, 8, 9, 10, 10, 9, 9, 8, 8, 7, 6, 6, 5, 4, 3],
};

const WEATHER_SHARE: Readonly<Record<Weather, number>> = { clear: 1, cloudy: 0.95, rain: 0.6, snow: 0.5 };

/** How many civilians the street holds right now (between MIN and MAX). */
export function crowdFor(hour: number, weekday: number, weather: Weather): number {
  const table = CROWD[dayKind(weekday)];
  const h = Math.floor(((hour % 24) + 24) % 24);
  const next = table[(h + 1) % 24]!;
  const here = table[h]!;
  const blended = here + (next - here) * (hour - Math.floor(hour));
  const n = Math.round(blended * WEATHER_SHARE[weather]);
  return Math.max(MIN_CIVILIANS, Math.min(MAX_CIVILIANS, n));
}

export type Slot = 'night' | 'dawn' | 'rush-am' | 'morning' | 'lunch' | 'afternoon' | 'rush-pm' | 'evening';

export function slotOf(hour: number): Slot {
  if (hour < 5.5 || hour >= 22) return 'night';
  if (hour < 7) return 'dawn';
  if (hour < 9.5) return 'rush-am';
  if (hour < 11.75) return 'morning';
  if (hour < 14) return 'lunch';
  if (hour < 16.75) return 'afternoon';
  if (hour < 19.25) return 'rush-pm';
  return 'evening';
}

type Mix = Readonly<Partial<Record<Archetype, number>>>;

const MIX: Readonly<Record<Slot, Mix>> = {
  night: { nightshift: 5, dogwalker: 3, phoner: 2, commuter: 1 },
  dawn: { jogger: 6, dogwalker: 4, nightshift: 3, commuter: 2, courier: 1 },
  'rush-am': { commuter: 10, student: 4, coffee: 5, courier: 2, jogger: 1, parent: 1 },
  morning: { courier: 3, parent: 3, elderly: 3, tourist: 2, dogwalker: 2, coffee: 2, commuter: 2, phoner: 1 },
  lunch: { coffee: 6, commuter: 5, phoner: 3, tourist: 2, elderly: 1, courier: 1, student: 1 },
  afternoon: { parent: 3, elderly: 3, student: 3, courier: 2, tourist: 2, phoner: 2, commuter: 2, dogwalker: 1 },
  'rush-pm': { commuter: 10, student: 3, jogger: 3, phoner: 2, dogwalker: 2, coffee: 1 },
  evening: { dogwalker: 5, jogger: 4, phoner: 2, commuter: 2, nightshift: 1, tourist: 1 },
};

/** Weekend: hardly any commuters, more families, tourists and joggers. */
const WEEKEND: Readonly<Partial<Record<Archetype, number>>> = { commuter: 0.15, student: 0.3, courier: 0.5, coffee: 1.4, tourist: 2.2, parent: 2, jogger: 1.6, dogwalker: 1.4 };
/** Bad weather keeps joggers, tourists and strollers home. */
const WET: Readonly<Partial<Record<Archetype, number>>> = { jogger: 0.15, tourist: 0.3, parent: 0.4, elderly: 0.5, dogwalker: 0.8 };

/** Weighted archetype table for this moment. */
export function mixFor(hour: number, weekday: number, weather: Weather): ReadonlyArray<readonly [Archetype, number]> {
  const weekend = dayKind(weekday) === 'weekend';
  const wet = weather === 'rain' || weather === 'snow';
  return (Object.entries(MIX[slotOf(hour)]) as [Archetype, number][]).map(([a, w]) => [a, w * (weekend ? WEEKEND[a] ?? 1 : 1) * (wet ? WET[a] ?? 1 : 1)] as const);
}

/** Commute hours, when people wait for the bus in a queue. */
export const isRush = (hour: number, weekday: number): boolean => dayKind(weekday) === 'weekday' && (slotOf(hour) === 'rush-am' || slotOf(hour) === 'rush-pm');
