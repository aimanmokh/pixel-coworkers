import { AFFORDANCES, isUseStation, type UseLook } from '../core/affordances';
import type { BreakSpot, SlotStation } from '../core/office';
import { BREAKS, isLunchHour, type Step } from '../core/routes';
import type { FlashKind } from '../core/director';
import type { Reaction } from './character-geometry';
import { hashString } from './person';
import { BREAK_AFTER_MS, BREAK_ARMS, BREAK_EVERY_MS } from './character-pace';
import type { Arms } from './person';
import type { Activity } from './people/poses';
import { sceneDayKey } from './scene-clock';

/**
 * How a person looks while using a piece of furniture (core/affordances.ts): hands, body
 * activity, and whether they are sat on it. Pure: everything comes from the station, the clock
 * and how long they have been there, so the same moment always looks the same.
 */

export interface UsePose {
  readonly arms: Arms;
  readonly activity: Activity | null;
  /** Head down: napping on a beanbag. */
  readonly nap?: boolean;
}

/** Alternate two arm poses: `a` for `aMs`, then `b` for the rest of each `cycle`. */
const beat = (into: number, cycle: number, aMs: number, a: Arms, b: Arms): Arms => (into % cycle < aMs ? a : b);

function lookPose(look: UseLook, into: number, tired: boolean): UsePose {
  switch (look) {
    case 'browse-book':
      return { arms: into < 1200 ? 'reach' : 'folder', activity: into < 1200 ? null : 'read-book' };
    case 'read-seated':
    case 'magazine':
      return { arms: 'folder', activity: null };
    case 'file-box':
      return { arms: beat(into, 3200, 1800, 'box', 'reach'), activity: null };
    case 'locker':
    case 'toss':
    case 'fetch':
      return { arms: into < 900 ? 'reach' : 'hold', activity: null };
    case 'watch-tv':
      return { arms: beat(into, 14_000, 9000, 'down', 'cup'), activity: 'watch-tv' };
    case 'lie-back':
      return tired ? { arms: 'down', activity: null, nap: into > 2500 } : { arms: 'phone', activity: null };
    case 'vend':
      return { arms: into < 1500 ? 'reach' : 'hold', activity: into < 1500 ? null : 'snack' };
    case 'sip':
      return { arms: 'cup', activity: null };
    case 'rack':
      return { arms: beat(into, 5000, 3500, 'type', 'reach'), activity: null };
    case 'sort':
    case 'pick':
      return { arms: beat(into, 2600, 1300, 'hold', 'reach'), activity: null };
    case 'sketch':
      return { arms: 'write', activity: null };
    case 'check-in':
      return { arms: 'down', activity: 'chat' };
    case 'brief':
      return { arms: beat(into, 4000, 1600, 'reach', 'down'), activity: beat(into, 4000, 1600, 'reach', 'down') === 'down' ? 'chat' : null };
  }
}

/** A lead's first minutes: sign in at reception, hang the coat, drop the bag in a locker. */
export const ARRIVAL: readonly Step[] = [
  { station: 'reception', ms: 1400 },
  { station: 'coatrack', ms: 900 },
  { station: 'lockers', ms: 2200 },
];

const BREAK_SPOT_SET: ReadonlySet<string> = new Set<BreakSpot>(['pingpong', 'arcade', 'snack', 'terrace']);

/**
 * The pose at a station the person was sent to for a furniture use or a break; null for the tool
 * stations whose look is decided by the act (the terminal, the board, the boss desk...).
 */
export function usePose(station: SlotStation, into: number, now: number, tired: boolean): UsePose | null {
  if (isUseStation(station)) return lookPose(AFFORDANCES[station].look, into, tired);
  if (BREAK_SPOT_SET.has(station)) {
    const spot = station as BreakSpot;
    return { arms: BREAK_ARMS[spot](now), activity: spot };
  }
  if (station === 'coatrack') return { arms: into < 800 ? 'reach' : 'down', activity: into < 800 ? 'coat' : null };
  return null;
}

/** Sat on the furniture itself, not on a chair beside it. */
export function perches(station: SlotStation): boolean {
  return isUseStation(station) && AFFORDANCES[station].perch === true;
}

/** Sat down at a station: on a perch, or on a chair (canteen bench, terrace seat). */
export function seatedAt(station: SlotStation, steps: readonly Step[]): boolean {
  return perches(station) || steps.some((s) => s.station === station && s.seated === true);
}

/** What an errand wants next, after a tick at its current stop. */
export type ErrandTick =
  | { readonly kind: 'stay' }
  | { readonly kind: 'next'; readonly station: SlotStation; readonly seated: boolean }
  | { readonly kind: 'done'; readonly leaving: boolean };

/**
 * One person's idle errand (a break, arriving, leaving): the stops still to do, the station in
 * use and since when, and what they carry between stops (lunch from the fridge, a snack). Pure
 * bookkeeping; the character does the walking.
 */
export class Errand {
  using: SlotStation | null = null;
  /** When they reached the station in use; null while still on the way. */
  since: number | null = null;
  steps: Step[] = [];
  /** Fetching the coat on the way out: the errand ends at the door. */
  leaving = false;
  carry: Arms | null = null;
  /** Set when a coat-rack stop finishes: true = hung up, false = taken down. */
  coat: boolean | null = null;

  clear(): void {
    this.using = null;
    this.since = null;
    this.steps = [];
    this.leaving = false;
  }

  start(steps: readonly Step[], leaving = false): Step | null {
    this.steps = [...steps];
    this.leaving = leaving;
    return this.steps[0] ?? null;
  }

  /** Heading for a station (a tool, a furniture use or an errand stop). */
  head(station: SlotStation): void {
    this.using = station;
    this.since = null;
  }

  arrive(now: number): void {
    this.since = now;
    this.carry = null;
  }

  /** At the current stop: stay its time unless `cutShort` (rain on the terrace), then move on. */
  tick(now: number, cutShort: (s: SlotStation) => boolean): ErrandTick {
    const step = this.steps[0];
    if (!step) return { kind: 'done', leaving: this.leaving };
    if (this.since === null) return { kind: 'stay' };
    if (now - this.since < step.ms && !cutShort(step.station)) return { kind: 'stay' };
    if (step.station === 'coatrack') this.coat = !this.leaving;
    this.carry = step.station === 'fridge' || step.station === 'vending' ? 'hold' : null;
    this.steps.shift();
    const next = this.steps[0];
    if (!next) return { kind: 'done', leaving: this.leaving };
    return { kind: 'next', station: next.station, seated: seatedAt(next.station, this.steps) };
  }

  /** How they look at the station in use, once there. */
  pose(now: number, tired: boolean): UsePose | null {
    if (!this.using || this.since === null) return null;
    return usePose(this.using, now - this.since, now, tired);
  }
}

/** Share of leads who eat in the canteen; the rest go out (a quiet office for 45 minutes). */
const CANTEEN_LUNCH_IN_10 = 7;

/**
 * Lunch at real lunchtime, once a day: the canteen errand (fridge, a table, the bins) for most,
 * or 'out' for the rest and whenever the canteen is full. Null outside lunch or if already eaten.
 */
export function lunchPlan(sid: string, hour: number, lastLunchDay: string, free: (s: SlotStation) => boolean, today = sceneDayKey()): readonly Step[] | 'out' | null {
  if (!isLunchHour(hour) || lastLunchDay === today) return null;
  const canteen = BREAKS.find((b) => b.name === 'lunch')!.steps;
  const eatsIn = hashString(`${sid}:lunch:${today}`) % 10 < CANTEEN_LUNCH_IN_10;
  return eatsIn && canteen.every((st) => free(st.station)) ? canteen : 'out';
}

/** A reaction to how a tool call went: a cheer for passing tests, a facepalm for a failure. */
export function flashReaction(kind: FlashKind, now: number): Reaction | null {
  if (kind === 'pass') return { arms: 'cheer', until: now + 900, bounce: true, face: 'happy' };
  if (kind === 'recover') return { arms: 'cheer', until: now + 1800, bounce: true, face: 'happy' };
  if (kind === 'fail' || kind === 'error') return { arms: 'facepalm', until: now + 1100, bounce: false, face: 'frustrated' };
  return null;
}

/** A dozing lead gets up for a break this much less often than one awake at the desk. */
export const ASLEEP_BREAK_FACTOR = 2;

/**
 * Is a lead due a break? After settling at the desk for a while (their own coffee rhythm plus a
 * margin), and not more often than every few minutes; a dozing lead only half as often.
 */
export function breakDue(p: { readonly lead: boolean; readonly asleep: boolean; readonly now: number; readonly phaseAt: number; readonly lastBreakAt: number; readonly settleMs: number }): boolean {
  if (!p.lead) return false;
  const every = BREAK_EVERY_MS * (p.asleep ? ASLEEP_BREAK_FACTOR : 1);
  return p.now - p.phaseAt > BREAK_AFTER_MS + p.settleMs && p.now - p.lastBreakAt > every;
}
