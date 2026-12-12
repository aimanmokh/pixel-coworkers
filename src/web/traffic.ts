import { COLS, ROWS } from '../core/office';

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
/** Footprint along x and across y, in tiles (1 tile = 0.5 m: a 4.5 x 1.8 m car is 9 x 3.6). */
export const VEHICLE_SIZE: Readonly<Record<VehicleKind, readonly [number, number]>> = { taxi: [9, 3.6], van: [10, 4], bus: [24, 5] };
/** The road runs y = ROWS + 4 .. ROWS + 16: two 3.25 m lanes (6.5 tiles) either side of the centre line. */
export const NEAR_LANE_Y = ROWS + 7.25;
export const FAR_LANE_Y = ROWS + 13.75;
const START_X = -18;
const END_X = COLS + 18;
const SPEED: Readonly<Record<VehicleKind, number>> = { taxi: 9, van: 10, bus: 6 };
/** Tiles over which a vehicle slows to its stop. */
const BRAKING = 6;
const STOP_MS = 2600;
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
    this.vehicles.push({ kind, x: START_X, y: stopAt === null ? FAR_LANE_Y : NEAR_LANE_Y, stopAt, waited: 0 });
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
    this.vehicles.push({ kind, x: START_X, y: FAR_LANE_Y, stopAt: null, waited: 0 });
  }

  private move(v: Vehicle, dtMs: number): void {
    const stopping = v.stopAt !== null && v.x < v.stopAt + 0.05 && v.waited < STOP_MS;
    if (stopping && v.x >= v.stopAt! - 0.05) {
      v.waited += dtMs;
      return;
    }
    const near = v.stopAt !== null && v.waited < STOP_MS ? Math.max(0.25, Math.min(1, (v.stopAt - v.x) / BRAKING)) : 1;
    v.x = Math.min(stopping ? v.stopAt! : Infinity, v.x + SPEED[v.kind] * near * (dtMs / 1000));
  }
}
