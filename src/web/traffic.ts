import { FRAME, onPlanApplied } from '../core/building';
import { STREET_SIZE } from './scale-spec';
import { BUS_STOP_KERB, BUS_STOP_X, CROSSING, FAR_LANE_Y as FAR, NEAR_LANE_Y as NEAR, NO_STOPPING } from './street-layout';

/**
 * Vehicles on the one-way street in front of the office. Some just pass by; some are events: a
 * taxi brings a new session, the bus brings a batch of hires to the shelter (and runs on its own
 * timetable, more often at rush hour), a courier van passes when an agent fetches the web, a cargo
 * bike for MCP calls, a sweeper when a context is compacted. Every vehicle keeps a gap to the one
 * ahead in its lane, stops at the give-way line while someone is on the zebra, and never stops on
 * the crossing or its zig-zags.
 *
 * The people side (who steps off the bus, who waits for it) uses this API:
 *   - `traffic.call('bus', BUS_STOP_X, sign)` asks for a bus to the stop (one at a time);
 *   - `traffic.onBusDoors(cb)` hears when its doors open and close, with the kerb points by them;
 *   - `traffic.busAtStop()`, `doorsOpen(v)` and `traffic.busArrivingAt(now)` say where it is;
 *   - `traffic.holdBus(ms)` keeps the doors open while people are still getting on or off;
 *   - `traffic.crossingOccupied = true` while anyone is on the zebra: cars stop for them.
 */

export type VehicleKind = 'taxi' | 'bus' | 'van' | 'sweeper' | 'bike';

/** What the bus's LED destination band says, in whose colour. */
export interface BusSign {
  readonly text: string;
  readonly colour: string;
}

export interface Vehicle {
  readonly id: number;
  readonly kind: VehicleKind;
  /** Tile x of the middle of the vehicle (it drives along +x). */
  x: number;
  /** Tile y of the middle of its lane. */
  readonly y: number;
  /** Where it pulls over, if it stops. */
  readonly stopAt: number | null;
  /** Time it has spent stopped so far, ms. */
  waited: number;
  /** Tiles per second over the last update (0 standing). */
  speed: number;
  /** Scene time until which its hazard lights flash. */
  hazardUntil: number;
  /** Extra ms its doors stay open (people still boarding). */
  hold: number;
  /** The bus's destination band; null for everything else. */
  readonly sign: BusSign | null;
}

export type DoorPhase = 'open' | 'close';

export interface BusDoorEvent {
  readonly phase: DoorPhase;
  readonly bus: Vehicle;
  /** Kerb points by the bus's doors, where people step on and off (tile x, y). */
  readonly kerb: readonly (readonly [number, number])[];
  readonly now: number;
}

/** Footprint along x and across y, in tiles (1 tile = 1 m: the scale sheet in scale-spec). */
export const VEHICLE_SIZE: Readonly<Record<VehicleKind, readonly [number, number]>> = STREET_SIZE;
/** The bus's sign when it carries nobody's helpers. */
export const DEFAULT_SIGN: BusSign = { text: 'COWORKERS', colour: '#ffcf73' };

/** Ms after the bus stops before its doors open, and before it leaves that they shut. */
export const DOOR_MS = 400;
const STOP_MS = 2600;
const MAX_HOLD_MS = 15_000;

/**
 * Where a vehicle asked to stop at `x` really stops: the bus at its shelter; anything else clear of
 * the crossing and its zig-zags (just past them, where a taxi may pull in).
 */
export function stopFor(kind: VehicleKind, x: number): number {
  if (kind === 'bus') return BUS_STOP_X;
  const half = VEHICLE_SIZE[kind][0] / 2;
  const blocked = x + half > NO_STOPPING.from && x - half < NO_STOPPING.to;
  return blocked ? NO_STOPPING.to + 0.5 + half : x;
}

/** Everything here measured from the street or the building, worked out again whenever the office is (onPlanApplied). */
function derive() {
  /** The middle of each 3 m lane (street-layout). */
  const NEAR_LANE_Y = NEAR;
  const FAR_LANE_Y = FAR;
  /** Where vehicles wait while someone is on the zebra (tile x of their front). */
  const GIVE_WAY_X = CROSSING.from - 0.6;
  /** Vehicles come on well before the bus stop (past the picture's left edge, which reaches just past the stop) and leave past the right. */
  const START_X = BUS_STOP_X - 23.5;
  /** Where the street comes into view at the picture's left edge. */
  const VIEW_FROM = START_X + 14;
  const END_X = FRAME.cols + 18;
  return { NEAR_LANE_Y, FAR_LANE_Y, GIVE_WAY_X, START_X, VIEW_FROM, END_X };
}

export let { NEAR_LANE_Y, FAR_LANE_Y, GIVE_WAY_X } = derive();
let { START_X, VIEW_FROM, END_X } = derive();
onPlanApplied(() => ({ NEAR_LANE_Y, FAR_LANE_Y, GIVE_WAY_X, START_X, VIEW_FROM, END_X } = derive()));
const SPEED: Readonly<Record<VehicleKind, number>> = { taxi: 9, van: 10, bus: 6, sweeper: 3.5, bike: 5.5 };
/** Tiles over which a vehicle slows to its stop. */
const BRAKING = 6;
/** Metres kept between a vehicle and the one ahead in its lane. */
const HEADWAY = 1.5;
const AMBIENT_MS: readonly [number, number] = [9_000, 22_000];
const MAX_VEHICLES = 7;

/** Rush hour on weekdays: 08:00-09:30 and 17:00-18:30. */
export function rushHour(hour: number, weekday: boolean): boolean {
  return weekday && ((hour >= 8 && hour < 9.5) || (hour >= 17 && hour < 18.5));
}

/** Quiet hours: no passing traffic. */
const quiet = (hour: number): boolean => hour < 6 || hour >= 23;

/** Ms between timetabled buses at this hour (rush hour often, the last ones late in the evening), or null for none. */
export function busHeadway(hour: number, weekday: boolean): number | null {
  if (quiet(hour)) return null;
  if (rushHour(hour, weekday)) return 70_000;
  return hour >= 19 ? 300_000 : 240_000;
}

/**
 * Don't block the box: whether a vehicle still short of the zebra would end up standing on the
 * stripes if it went as far as `limit` (so it waits at the give-way line instead).
 */
export function blocksCrossing(v: Pick<Vehicle, 'kind' | 'x'>, limit: number): boolean {
  const half = VEHICLE_SIZE[v.kind][0] / 2;
  if (!Number.isFinite(limit) || v.x + half > GIVE_WAY_X + 0.01) return false;
  return limit + half > CROSSING.from && limit - half < CROSSING.to + 1;
}

/** Still on its way to its stop, or standing at it: it will be there for a while. */
const pullingIn = (v: Vehicle): boolean => v.stopAt !== null && v.waited < STOP_MS + v.hold;

const doorsShutAt = (v: Vehicle): number => STOP_MS + v.hold - DOOR_MS;

/** Whether a vehicle is standing at its stop now. */
export function isStopped(v: Vehicle): boolean {
  return v.stopAt !== null && v.waited > 0 && v.waited < STOP_MS + v.hold;
}

/** Whether the bus's doors are open (it has stopped, and is not about to pull away). */
export function doorsOpen(v: Vehicle): boolean {
  return v.kind === 'bus' && isStopped(v) && v.waited >= DOOR_MS && v.waited < doorsShutAt(v);
}

export class Traffic {
  readonly vehicles: Vehicle[] = [];
  /** Set by the people side while anyone is on the zebra: vehicles wait at the give-way line. */
  crossingOccupied = false;
  private nextAmbient = 0;
  private ambientCount = 0;
  private nextBus = 0;
  private ids = 0;
  private readonly listeners = new Set<(e: BusDoorEvent) => void>();

  constructor() {
    // A moved or resized building moves the road: vehicles on the old lanes would stand in the office
    onPlanApplied(() => void this.vehicles.splice(0));
  }

  /** Something happened in the office worth a vehicle. `sign` is the bus's destination. */
  call(kind: VehicleKind, stopAt: number | null, sign: BusSign | null = null): void {
    // One of each at a time: a burst of events sends one vehicle, never a convoy (a van per web fetch queued up at night).
    if (this.vehicles.some((v) => v.kind === kind && (v.stopAt !== null || stopAt === null))) return;
    if (this.vehicles.length >= MAX_VEHICLES) return;
    const stop = stopAt === null ? null : stopFor(kind, stopAt);
    const lane = stop !== null || kind === 'sweeper' || kind === 'bike' ? NEAR_LANE_Y : FAR_LANE_Y;
    this.spawn(kind, lane, stop, kind === 'bus' ? (sign ?? DEFAULT_SIGN) : null);
  }

  /** Hear when the bus's doors open and shut at the stop. Returns a function that stops listening. */
  onBusDoors(cb: (e: BusDoorEvent) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  /** The bus standing at the shelter, if any. */
  busAtStop(): Vehicle | null {
    return this.vehicles.find((v) => v.kind === 'bus' && v.stopAt === BUS_STOP_X && isStopped(v)) ?? null;
  }

  /** When the next bus will open its doors at the stop (scene ms), or null if none is on its way. */
  busArrivingAt(now: number): number | null {
    const bus = this.vehicles.find((v) => v.kind === 'bus' && v.stopAt === BUS_STOP_X && v.waited < DOOR_MS);
    if (!bus) return null;
    const left = Math.max(0, BUS_STOP_X - bus.x);
    return now + (left / SPEED.bus) * 1000 * 1.35 + (DOOR_MS - bus.waited);
  }

  /** Keep the bus at the stop a little longer (people still boarding), up to 15 s in all. */
  holdBus(ms: number): void {
    const bus = this.busAtStop();
    if (bus) bus.hold = Math.min(MAX_HOLD_MS, bus.hold + ms);
  }

  /** Flash a vehicle's hazards for `ms`: one standing at a stop first, else the one nearest the door. */
  hazard(now: number, ms = 3000): Vehicle | null {
    const onScreen = this.vehicles.filter((v) => v.x > VIEW_FROM && v.x < FRAME.cols);
    const pick = onScreen.find(isStopped) ?? [...onScreen].sort((a, b) => Math.abs(a.x - CROSSING.from) - Math.abs(b.x - CROSSING.from))[0];
    if (!pick) return null;
    pick.hazardUntil = now + ms;
    return pick;
  }

  /** Advance the street by `dtMs`. `hour` sets the traffic (quiet at night, busy at rush hour). */
  update(dtMs: number, now: number, hour: number, weekday = true): void {
    this.timetable(now, hour, weekday);
    for (const v of this.vehicles) this.move(v, dtMs, now);
    for (let i = this.vehicles.length - 1; i >= 0; i--) if (this.vehicles[i]!.x > END_X) this.vehicles.splice(i, 1);
  }

  private timetable(now: number, hour: number, weekday: boolean): void {
    if (now >= this.nextAmbient) {
      this.ambientCount += 1;
      if (!quiet(hour)) this.callAmbient();
      const [lo, hi] = AMBIENT_MS;
      const pace = quiet(hour) ? 3 : rushHour(hour, weekday) ? 0.45 : 1;
      this.nextAmbient = now + (lo + (((this.ambientCount * 7919) % 1000) / 1000) * (hi - lo)) * pace;
    }
    const headway = busHeadway(hour, weekday);
    if (headway === null || now < this.nextBus) return;
    if (this.nextBus > 0) this.call('bus', BUS_STOP_X);
    this.nextBus = now + headway;
  }

  private callAmbient(): void {
    if (this.vehicles.length >= MAX_VEHICLES - 1) return;
    this.spawn(this.ambientCount % 3 === 0 ? 'van' : 'taxi', FAR_LANE_Y, null, null);
  }

  /** Enter off-screen, behind whatever is still entering the same lane. */
  private spawn(kind: VehicleKind, y: number, stopAt: number | null, sign: BusSign | null): void {
    const v: Vehicle = { id: ++this.ids, kind, x: START_X, y, stopAt, waited: 0, speed: 0, hazardUntil: 0, hold: 0, sign };
    this.vehicles.push(v);
    v.x = Math.min(START_X, this.limitBehind(v));
  }

  private move(v: Vehicle, dtMs: number, now: number): void {
    const from = v.x;
    const stopping = v.stopAt !== null && v.x < v.stopAt + 0.05 && v.waited < STOP_MS + v.hold;
    if (stopping && v.x >= v.stopAt! - 0.05) {
      this.wait(v, dtMs, now);
      v.speed = 0;
      return;
    }
    const target = Math.min(stopping ? v.stopAt! : Infinity, this.giveWay(v));
    const ease = Number.isFinite(target) ? Math.max(0.25, Math.min(1, (target - v.x) / BRAKING)) : 1;
    const wanted = Math.min(target, v.x + SPEED[v.kind] * ease * (dtMs / 1000));
    v.x = Math.max(v.x, Math.min(wanted, this.limitBehind(v)));
    v.speed = dtMs > 0 ? ((v.x - from) * 1000) / dtMs : 0;
  }

  /** Standing at the stop: count the wait, and tell listeners when the bus's doors open and shut. */
  private wait(v: Vehicle, dtMs: number, now: number): void {
    const before = v.waited;
    v.waited += dtMs;
    if (v.kind !== 'bus') return;
    if (before < DOOR_MS && v.waited >= DOOR_MS) this.emit('open', v, now);
    const shut = doorsShutAt(v);
    if (before < shut && v.waited >= shut) this.emit('close', v, now);
  }

  private emit(phase: DoorPhase, bus: Vehicle, now: number): void {
    for (const cb of this.listeners) cb({ phase, bus, kerb: BUS_STOP_KERB, now });
  }

  /** While someone is on the zebra, the furthest a vehicle still short of the give-way line may go. */
  private giveWay(v: Vehicle): number {
    const half = VEHICLE_SIZE[v.kind][0] / 2;
    if (!this.crossingOccupied || v.x + half > GIVE_WAY_X + 0.01) return Infinity;
    return GIVE_WAY_X - half;
  }

  /** The furthest a vehicle may go: a safe gap behind the nearest vehicle ahead in its lane, never stopping on the zebra. */
  private limitBehind(v: Vehicle): number {
    let limit = Infinity;
    let settles = Infinity;
    for (const o of this.vehicles) {
      if (o === v || o.y !== v.y || o.x <= v.x) continue;
      const gap = VEHICLE_SIZE[o.kind][0] / 2 + VEHICLE_SIZE[v.kind][0] / 2 + HEADWAY;
      limit = Math.min(limit, o.x - gap);
      settles = Math.min(settles, (pullingIn(o) ? Math.max(o.x, o.stopAt!) : Infinity) - gap);
    }
    return blocksCrossing(v, Number.isFinite(settles) ? settles : limit) ? Math.min(limit, GIVE_WAY_X - VEHICLE_SIZE[v.kind][0] / 2) : limit;
  }
}
