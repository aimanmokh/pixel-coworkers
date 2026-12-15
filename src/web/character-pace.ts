import type { BreakSpot } from '../core/office';
import type { Arms } from './person';

/** How fast and how often people in the office do things: walking, breaks, lunch, stretching. */

export const WALK_TILES_PER_SEC = 4.4;
/** The boss with Shift held. */
export const RUN_TILES_PER_SEC = 7.8;
/** Seconds to ease up to walking pace from a standstill, and down again before stopping. */
export const WALK_EASE_S = 0.2;
/**
 * The walk cycle advances by distance, not time, so feet never slide: one of its 8 frames per
 * 6 world px, about 12 fps at the normal pace (docs/CHIBI.md section 3).
 */
export const WALK_PX_PER_FRAME = 6;
export const WALK_FRAMES = 8;
/** Thoughts shorter than this stay invisible, or the office would flicker. */
export const THINK_VISIBLE_AFTER_MS = 3_000;
export const THINK_TIMER_AFTER_MS = 15_000;
export const COFFEE_STAY_MS = 9_000;
export const LEAVE_AFTER_MS = 30 * 60_000;

export type IdlePhase = 'arrive' | 'hang' | 'return' | 'sit' | 'coffee' | 'break' | 'sleep' | 'lunch' | 'leave';

/** How long a break lasts, by where it is taken. */
export const BREAK_MS: Readonly<Record<BreakSpot, number>> = { pingpong: 26_000, arcade: 18_000, snack: 32_000, terrace: 28_000 };
/** A lead takes a longer break only after sitting idle this long, and not more often than this. */
export const BREAK_AFTER_MS = 40_000;
export const BREAK_EVERY_MS = 4 * 60_000;
/** What hands do on a break: rally the ball, tap the buttons, eat, or just relax. */
export const BREAK_ARMS: Readonly<Record<BreakSpot, (now: number) => Arms>> = {
  pingpong: (now) => (Math.floor(now / 450) % 2 === 0 ? 'raise' : 'swing'),
  arcade: () => 'type',
  snack: (now) => (Math.floor(now / 1600) % 3 === 0 ? 'cup' : 'hold'),
  terrace: (now) => (Math.floor(now / 5000) % 4 === 0 ? 'cup' : 'down'),
};

export const LUNCH_AFTER_IDLE_MS = 5 * 60_000;
export const LUNCH_LENGTH_MS = 45 * 60_000;
export const isLunchtime = (d: Date): boolean => d.getHours() * 60 + d.getMinutes() >= 12 * 60 && d.getHours() * 60 + d.getMinutes() < 13 * 60 + 30;

export const STRETCH_EVERY_MS = 25 * 60_000;

