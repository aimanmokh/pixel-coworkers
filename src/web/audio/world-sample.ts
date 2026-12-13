import { FRIDGE_OPEN_AFTER_MS } from '../canteen-life';
import type { WorldPoint } from './spatial';
import type { TriggerId } from './triggers';

/**
 * What the sound wire looks at in the world a few times a second (sampled in world-read.ts),
 * and the triggers fired by what changed since the last look. Pure, so it is tested without a page.
 */

export interface PersonSample {
  readonly sid: string;
  /** Top-down world pixels. */
  readonly x: number;
  readonly y: number;
  readonly seated: boolean;
  readonly walking: boolean;
  readonly atCoffee: boolean;
  /** Ping-pong, arcade, snack... (people/poses.ts Activity). */
  readonly activity: string | null;
  readonly waiting: boolean;
  readonly inServerRoom: boolean;
  readonly atDoor: boolean;
  readonly atKiosk: boolean;
}

export interface VehicleSample {
  readonly id: number;
  readonly kind: 'taxi' | 'bus' | 'van' | 'sweeper' | 'bike';
  /** World pixels, like people. */
  readonly x: number;
  readonly y: number;
  readonly stopped: boolean;
  readonly doorsOpen: boolean;
}

export interface WorldSample {
  /** People on screen (not hidden). */
  readonly people: readonly PersonSample[];
  readonly vehicles: readonly VehicleSample[];
  /** Someone is on the zebra crossing. */
  readonly crossing: boolean;
  readonly microwave: boolean;
  /** Who the camera follows, if anyone. */
  readonly followed: string | null;
  /** How many times the boss has petted the office dog, and where the dog is (world pixels). */
  readonly pet?: { readonly count: number; readonly at: WorldPoint };
}

export interface Fire {
  readonly trigger: TriggerId;
  /** Where it happens; null means "at the sound's own anchor" (manifest). */
  readonly at: WorldPoint | null;
  readonly delayMs?: number;
}

const point = (p: { readonly x: number; readonly y: number }): WorldPoint => ({ x: p.x, y: p.y });
const rose = <T>(before: T | undefined, now: T, key: (v: T) => boolean): boolean => before !== undefined && !key(before) && key(now);

/** Edges for one person who was already here last look. */
function personEdges(was: PersonSample, now: PersonSample): Fire[] {
  const at = point(now);
  const fires: Fire[] = [];
  if (was.seated !== now.seated) fires.push({ trigger: 'sit-stand', at });
  if (rose(was, now, (p) => p.waiting)) fires.push({ trigger: 'waiting', at });
  if (rose(was, now, (p) => p.atCoffee)) fires.push({ trigger: 'coffee', at }, { trigger: 'fridge', at: null, delayMs: FRIDGE_OPEN_AFTER_MS });
  if (rose(was, now, (p) => p.atDoor)) fires.push({ trigger: 'door', at: null });
  if (rose(was, now, (p) => p.inServerRoom)) fires.push({ trigger: 'server-door', at: null });
  if (rose(was, now, (p) => p.atKiosk)) fires.push({ trigger: 'kiosk', at: null });
  if (rose(was, now, (p) => p.activity === 'snack')) fires.push({ trigger: 'snack-run', at: null });
  return fires;
}

/** States that keep sounding while they last (their cooldowns set the rhythm). */
function ongoing(next: WorldSample): Fire[] {
  const fires: Fire[] = [];
  const doing = (a: string): PersonSample[] => next.people.filter((p) => p.activity === a);
  if (doing('pingpong').length >= 2) fires.push({ trigger: 'rally', at: null });
  const player = doing('arcade')[0];
  if (player) fires.push({ trigger: 'arcade', at: null });
  const walker = next.people.find((p) => p.sid === next.followed && p.walking);
  if (walker) fires.push({ trigger: 'followed-walks', at: point(walker) });
  if (next.crossing) fires.push({ trigger: 'crossing', at: null });
  return fires;
}

function vehicleEdges(prev: WorldSample, next: WorldSample): Fire[] {
  const before = new Map(prev.vehicles.map((v) => [v.id, v]));
  return next.vehicles.flatMap((v): Fire[] => {
    const was = before.get(v.id);
    const at = point(v);
    if (!was) return v.kind === 'bus' ? [{ trigger: 'bus-arrives', at }] : v.kind === 'sweeper' ? [{ trigger: 'sweeper', at }] : [];
    if (!was.stopped && v.stopped) return v.kind === 'bus' ? [{ trigger: 'bus-stops', at }] : v.kind === 'taxi' ? [{ trigger: 'taxi-arrives', at }] : [];
    return was.doorsOpen !== v.doorsOpen ? [{ trigger: 'bus-doors', at }] : [];
  });
}

/** Everything that should sound between two looks; the first look (prev null) only starts ongoing states. */
export function worldFires(prev: WorldSample | null, next: WorldSample): Fire[] {
  if (!prev) return [];
  const before = new Map(prev.people.map((p) => [p.sid, p]));
  const people = next.people.flatMap((p) => {
    const was = before.get(p.sid);
    return was ? personEdges(was, p) : [];
  });
  const microwave: Fire[] = !prev.microwave && next.microwave ? [{ trigger: 'microwave', at: null }] : [];
  const petted: Fire[] = prev.pet && next.pet && next.pet.count > prev.pet.count ? [{ trigger: 'dog-petted', at: next.pet.at }] : [];
  return [...people, ...microwave, ...petted, ...vehicleEdges(prev, next), ...ongoing(next)];
}
