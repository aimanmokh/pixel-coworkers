import { FAVOURITES } from '../core/routes';
import { hashString } from './person';

/** Who a coworker is: their name and their habits, fixed per session id so they are the same every time. */

/** A worker's habits, fixed for the whole session (derived from its id, so the same every time). */
export interface Traits {
  readonly coffeeAfterMs: number;
  readonly coffeeCooldownMs: number;
  readonly sleepAfterMs: number;
  readonly pace: number;
  /** The break they go for most (core/routes.ts FAVOURITES). */
  readonly favourite: string;
  /** Up for small talk: chats more often and longer. */
  readonly sociable: boolean;
}

export function traitsFor(sid: string): Traits {
  const h = hashString(`${sid}:traits`);
  return {
    coffeeAfterMs: 12_000 + (h % 29) * 1000,
    coffeeCooldownMs: 180_000 + ((h >>> 5) % 181) * 1000,
    sleepAfterMs: 120_000 + ((h >>> 11) % 121) * 1000,
    pace: 0.92 + ((h >>> 17) % 17) / 100,
    favourite: FAVOURITES[hashString(`${sid}:favourite`) % FAVOURITES.length]!,
    sociable: (h >>> 23) % 3 !== 0,
  };
}

export const FIRST_NAMES: readonly string[] = [
  'Aisyah', 'Danial', 'Mei Ling', 'Arjun', 'Farah', 'Hakim', 'Siti', 'Kumar', 'Nadia', 'Wei Jie',
  'Amir', 'Priya', 'Zara', 'Haris', 'Lina', 'Rizal', 'Sofia', 'Iqbal', 'Hana', 'Jason',
  'Alya', 'Faiz', 'Kavitha', 'Irfan', 'Yuki', 'Omar', 'Dina', 'Ravi', 'Sara', 'Adam',
];

/** The name a session would like; the office picks the next free one if it is taken. */
export function preferredName(sid: string): string {
  return FIRST_NAMES[hashString(`${sid}:name`) % FIRST_NAMES.length]!;
}

/** First free name, starting from the session's preferred one. */
export function uniqueName(sid: string, taken: ReadonlySet<string>): string {
  const start = hashString(`${sid}:name`) % FIRST_NAMES.length;
  for (let i = 0; i < FIRST_NAMES.length; i++) {
    const name = FIRST_NAMES[(start + i) % FIRST_NAMES.length]!;
    if (!taken.has(name)) return name;
  }
  for (let n = 2; ; n++) {
    const name = `${FIRST_NAMES[start]!} ${n}`;
    if (!taken.has(name)) return name;
  }
}

