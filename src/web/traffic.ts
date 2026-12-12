import { COLS } from '../core/office';
import { STREET_SIZE } from './scale-spec';
import { BUS_STOP_X, CROSSING, FAR_LANE_Y as FAR, NEAR_LANE_Y as NEAR } from './street-layout';

/**
 * Cars on the street in front of the office. Some just pass by now and then;
 * some are events: a taxi brings a new session to the door, the bus brings a
 * batch of hires to the stop, a courier van passes when an agent fetches the
 * web. All of it is drawn outside, so it never gets in anyone's way.
 */

export type VehicleKind = 'taxi' | 'bus' | 'van';

export interface Vehicle {
  readonly kind: VehicleKind;
  /** Tile x of the middle of the vehicle (it drives along +x). */
  x: number;
  /** Tile y of the middle of its lane. */
  readonly y: number;
  /** Where it pulls over, if it stops. */
  readonly stopAt: number | null;
  /** Time it has spent stopped so far, ms. */
  waited: number;
}

/** Vehicles that pull over use the near lane (by the kerb); everything passing by uses the far one. */
/** Footprint along x and across y, in tiles (1 tile = 1 m: the scale sheet in scale-spec). */
export const VEHICLE_SIZE: Readonly<Record<VehicleKind, readonly [number, number]>> = STREET_SIZE;
/** The middle of each 3 m lane (street-layout). */
export const NEAR_LANE_Y = NEAR;
export const FAR_LANE_Y = FAR;

/**
 * Where a vehicle asked to stop at `x` really stops: the bus at its shelter, anything else short
 * of the zebra crossing so it never stands on it.
 */
export function stopFor(kind: VehicleKind, x: number): number {
  if (kind === 'bus') return BUS_STOP_X;
  const half = VEHICLE_SIZE[kind][0] / 2;
  const onCrossing = x + half > CROSSING.from - 0.5 && x - half < CROSSING.to + 1.5;
  return onCrossing ? CROSSING.from - 0.5 - half : x;
}
const START_X = -18;
const END_X = COLS + 18;
const SPEED: Readonly<Record<VehicleKind, number>> = { taxi: 9, van: 10, bus: 6 };
/** Tiles over which a vehicle slows to its stop. */
const BRAKING = 6;
const STOP_MS = 2600;
/** Metres kept between a vehicle and the one ahead in its lane. */
const HEADWAY = 1.5;
const AMBIENT_MS: readonly [number, number] = [9_000, 22_000];
/** One event vehicle of each kind at a time is plenty. */
const MAX_VEHICLES = 4;

export class Traffic {
  readonly vehicles: Vehicle[] = [];
  private nextAmbient = 0;
  private ambientCount = 0;

  /** Something happened in the office worth a vehicle. */
  call(kind: VehicleKind, stopAt: number | null): void {
    if (this.vehicles.some((v) => v.kind === kind && v.stopAt !== null) || this.vehicles.length >= MAX_VEHICLES) return;
    const stop = stopAt === null ? null : stopFor(kind, stopAt);
    this.spawn({ kind, x: START_X, y: stop === null ? FAR_LANE_Y : NEAR_LANE_Y, stopAt: stop, waited: 0 });
  }

  update(dtMs: number, now: number, quietHours: boolean): void {
    if (now >= this.nextAmbient) {
      this.ambientCount += 1;
      if (!quietHours) this.callAmbient();
      const [lo, hi] = AMBIENT_MS;
      this.nextAmbient = now + lo + ((this.ambientCount * 7919) % 1000) / 1000 * (hi - lo) * (quietHours ? 3 : 1);
    }
    for (const v of this.vehicles) this.move(v, dtMs);
    for (let i = this.vehicles.length - 1; i >= 0; i--) if (this.vehicles[i]!.x > END_X) this.vehicles.splice(i, 1);
  }

  private callAmbient(): void {
    if (this.vehicles.length >= MAX_VEHICLES - 1) return;
    const kind: VehicleKind = this.ambientCount % 3 === 0 ? 'van' : 'taxi';
    this.spawn({ kind, x: START_X, y: FAR_LANE_Y, stopAt: null, waited: 0 });
  }

  /** Enter off-screen, behind whatever is still entering the same lane. */
  private spawn(v: Vehicle): void {
    this.vehicles.push(v);
    v.x = Math.min(START_X, this.limitBehind(v));
  }

  private move(v: Vehicle, dtMs: number): void {
    const stopping = v.stopAt !== null && v.x < v.stopAt + 0.05 && v.waited < STOP_MS;
    if (stopping && v.x >= v.stopAt! - 0.05) {
      v.waited += dtMs;
      return;
    }
    const near = v.stopAt !== null && v.waited < STOP_MS ? Math.max(0.25, Math.min(1, (v.stopAt - v.x) / BRAKING)) : 1;
    const wanted = Math.min(stopping ? v.stopAt! : Infinity, v.x + SPEED[v.kind] * near * (dtMs / 1000));
    v.x = Math.max(v.x, Math.min(wanted, this.limitBehind(v)));
  }

  /** The furthest a vehicle may go: a safe gap behind the nearest vehicle ahead in its lane. */
  private limitBehind(v: Vehicle): number {
    let limit = Infinity;
    for (const o of this.vehicles) {
      if (o === v || o.y !== v.y || o.x <= v.x) continue;
      limit = Math.min(limit, o.x - VEHICLE_SIZE[o.kind][0] / 2 - VEHICLE_SIZE[v.kind][0] / 2 - HEADWAY);
    }
    return limit;
  }
}
