import { isBuildCheck } from './build-check';
import type { Act, Intent, StationId } from './director';
import type { SlotStation } from './office';

/**
 * Which events send people where (docs/LIVING-OFFICE.md). Two tables:
 *  - WORK_ROUTES: while a session is busy, each act goes to the furniture that says what it is
 *    doing (reading at the bookcases, builds in the server room, compaction at the filing rows).
 *  - BREAKS: when a lead is idle, where they spend a break, weighted by the hour, the weather and
 *    what just happened in their session.
 * Pure data and pure choices, so they are tested without a browser.
 */

export interface WorkRoute {
  readonly act: Act;
  /** Only intents the director sent to this station (a peer's message stays at the desk). */
  readonly from?: StationId;
  /** Only when the tool label matches. */
  readonly label?: RegExp | ((label: string) => boolean);
  /** Only thoughts at least this long (seconds, from "thought for Ns"). */
  readonly minThinkSecs?: number;
  /** Candidates; consecutive intents take turns among those that exist on the floor. */
  readonly to: readonly SlotStation[];
}

/** Long-running or infrastructure commands: servers, containers, deploys (tests and builds are build checks). */
const INFRA_CMD = /\b(serve|server|dev|start|docker|compose|deploy|kubectl|ssh|terraform|migrate|watch)\b/i;

/**
 * The most people at once at the whiteboard or the build terminal beside the build light. When a
 * station is at its cap, work sent there is done at the person's own desk instead (monitor lit).
 */
export const STATION_CROWD_CAP = 2;
const CAPPED: ReadonlySet<SlotStation> = new Set<SlotStation>(['board', 'terminal']);

/** Is this station at its crowd cap with `inUse` people working there? */
export function atCrowdCap(s: SlotStation, inUse: number): boolean {
  return CAPPED.has(s) && inUse >= STATION_CROWD_CAP;
}

/** First match wins. Anything unmatched goes where the director said. */
export const WORK_ROUTES: readonly WorkRoute[] = [
  { act: 'bash', label: isBuildCheck, to: ['board', 'terminal'] },
  { act: 'bash', label: INFRA_CMD, to: ['racks'] },
  { act: 'read', to: ['cabinet', 'books'] },
  { act: 'browse', to: ['kiosk', 'shelf'] },
  { act: 'skill', to: ['shelf', 'books'] },
  { act: 'mail', from: 'mail', to: ['mail', 'sorting'] },
  { act: 'design', to: ['studio', 'drawing', 'swatches'] },
  { act: 'archive', to: ['filing'] },
  { act: 'delegate', from: 'here', to: ['brief', 'huddle'] },
  { act: 'think', from: 'here', minThinkSecs: 30, to: ['nook'] },
  { act: 'think', from: 'here', minThinkSecs: 12, to: ['cooler'] },
];

/** Seconds from a thinking intent's label ("thought for 14s"), 0 when unknown. */
export function thinkSecs(label: string): number {
  const m = /thought for (\d+)s/.exec(label);
  return m ? Number(m[1]) : 0;
}

function matches(r: WorkRoute, i: Pick<Intent, 'act' | 'station' | 'label'>): boolean {
  if (r.act !== i.act) return false;
  if (r.from !== undefined && r.from !== i.station) return false;
  if (r.label && !(typeof r.label === 'function' ? r.label(i.label) : r.label.test(i.label))) return false;
  return r.minThinkSecs === undefined || thinkSecs(i.label) >= r.minThinkSecs;
}

/**
 * Where an intent is really carried out. `turn` varies the pick between candidates (each person
 * counts their own errands); `exists` says whether the floor has that station at all; `waiting`
 * says how many would be ahead of them there (0: a place is free); `full` says a station is at its
 * crowd cap. Starting from the person's turn, the candidate with the fewest ahead wins, so a crowd
 * sent off at once spreads over the candidates instead of queueing at the first. Falls back to the
 * director's own station, and to the desk when every place it could go is full.
 */
export function routeFor(
  i: Pick<Intent, 'act' | 'station' | 'label'>,
  turn: number,
  exists: (s: SlotStation) => boolean,
  waiting: (s: SlotStation) => number = () => 0,
  full: (s: SlotStation) => boolean = () => false,
): StationId | SlotStation {
  const route = WORK_ROUTES.find((r) => matches(r, i));
  const present = route?.to.filter(exists) ?? [];
  const open = present.filter((s) => !full(s));
  if (present.length > 0 && open.length === 0) return 'desk';
  if (open.length === 0) return isSlotStation(i.station) && full(i.station) ? 'desk' : i.station;
  const inTurn = open.map((_, k) => open[(turn + k) % open.length]!);
  return inTurn.reduce((best, s) => (waiting(s) < waiting(best) ? s : best));
}

/** Director stations that are also places on the floor (not the desk, a peer or "here"). */
function isSlotStation(s: StationId): s is StationId & SlotStation {
  return s !== 'desk' && s !== 'peer' && s !== 'here';
}

/** One stop of an idle errand: where, how long (ms), and whether they sit down there. */
export interface Step {
  readonly station: SlotStation;
  readonly ms: number;
  readonly seated?: boolean;
}

export type Weather = 'clear' | 'cloudy' | 'rain' | 'snow';

/** What a break choice depends on. */
export interface BreakContext {
  /** Hour of the day, 0 to 24 (honours ?hour=). */
  readonly hour: number;
  readonly weather: Weather;
  /** The session compacted since the last break: a snack is due. */
  readonly afterCompact: boolean;
  /** The context window is nearly full (90% or more): they are worn out. */
  readonly tired: boolean;
  /** Another idle colleague could make a ping-pong pair. */
  readonly partner: boolean;
  /** Stations with a free spot right now. */
  free(s: SlotStation): boolean;
  /** This person's favourite break (their habit): chosen more often. */
  readonly favourite?: string;
}

export interface BreakOption {
  readonly name: string;
  readonly steps: readonly Step[];
  weight(c: BreakContext): number;
  /** Needs a second player (ping-pong). */
  readonly pair?: boolean;
}

export const isLunchHour = (h: number): boolean => h >= 12 && h < 13.5;
const afternoon = (h: number): boolean => h >= 14 && h < 17.5;
const evening = (h: number): boolean => h >= 18 || h < 6;
/** The terrace is for dry daylight only. */
export const terraceOpen = (c: Pick<BreakContext, 'hour' | 'weather'>): boolean => (c.weather === 'clear' || c.weather === 'cloudy') && c.hour >= 8 && c.hour < 20;

const S = 1000;
/** The game lounge is the afternoon slump; lunch fills the canteen; the terrace only in good weather. */
export const BREAKS: readonly BreakOption[] = [
  { name: 'ping-pong', pair: true, steps: [{ station: 'pingpong', ms: 26 * S }], weight: (c) => (afternoon(c.hour) ? 5 : 2) },
  { name: 'arcade', steps: [{ station: 'arcade', ms: 18 * S }], weight: (c) => (afternoon(c.hour) ? 4 : evening(c.hour) ? 3 : 1.5) },
  { name: 'tv', steps: [{ station: 'tv', ms: 30 * S, seated: true }], weight: (c) => (afternoon(c.hour) ? 4 : evening(c.hour) ? 4 : 1.5) },
  { name: 'beanbag', steps: [{ station: 'beanbag', ms: 24 * S, seated: true }], weight: (c) => (c.tired ? 8 : afternoon(c.hour) ? 2.5 : 1) },
  {
    name: 'lunch',
    steps: [{ station: 'fridge', ms: 2.5 * S }, { station: 'snack', ms: 60 * S, seated: true }, { station: 'bins', ms: 1.2 * S }],
    weight: (c) => (isLunchHour(c.hour) ? 30 : 0),
  },
  { name: 'canteen', steps: [{ station: 'snack', ms: 32 * S, seated: true }], weight: (c) => (isLunchHour(c.hour) ? 0 : 1.5) },
  { name: 'snack run', steps: [{ station: 'vending', ms: 3.5 * S }, { station: 'bins', ms: 1.2 * S }], weight: (c) => (c.afterCompact ? 40 : 1) },
  { name: 'terrace', steps: [{ station: 'terrace', ms: 28 * S, seated: true }], weight: (c) => (terraceOpen(c) ? (c.weather === 'clear' ? 3.5 : 1.5) : 0) },
  { name: 'browse the books', steps: [{ station: 'books', ms: 14 * S }, { station: 'nook', ms: 26 * S, seated: true }], weight: () => 1.5 },
  { name: 'magazine in the lobby', steps: [{ station: 'lounge', ms: 22 * S, seated: true }], weight: () => 0.8 },
  { name: 'water cooler', steps: [{ station: 'cooler', ms: 12 * S }], weight: (c) => (c.hour < 12 ? 1.5 : 1) },
];

const FAVOURITE_BOOST = 2.5;
const weighed = (o: BreakOption, c: BreakContext): number => o.weight(c) * (c.favourite === o.name ? FAVOURITE_BOOST : 1);

/** Everyday break names a person can have as their favourite (not the event-driven ones). */
export const FAVOURITES: readonly string[] = ['ping-pong', 'arcade', 'tv', 'beanbag', 'canteen', 'terrace', 'browse the books', 'water cooler'];

/** Usable right now: every stop exists with a free spot, a partner if it needs one, and some weight. */
function usable(o: BreakOption, c: BreakContext): boolean {
  return weighed(o, c) > 0 && (!o.pair || c.partner) && o.steps.every((s) => c.free(s.station));
}

/** A weighted pick; `roll` is 0..1 (a hash of who and which break, so it is stable and testable). */
export function pickBreak(c: BreakContext, roll: number): BreakOption | null {
  const open = BREAKS.filter((o) => usable(o, c));
  const total = open.reduce((n, o) => n + weighed(o, c), 0);
  let left = roll * total;
  for (const o of open) {
    left -= weighed(o, c);
    if (left < 0) return o;
  }
  return open.at(-1) ?? null;
}

/** Coffee comes round sooner in the morning. */
export function coffeeCooldownMs(base: number, hour: number): number {
  return hour >= 7 && hour < 11 ? base / 2 : base;
}
