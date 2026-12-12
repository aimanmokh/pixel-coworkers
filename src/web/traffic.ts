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
  /** Tile x of the vehicle (it drives along +x). */
  x: number;
  /** Tile y of the lane. */
  readonly y: number;
  /** Where it pulls over, if it stops. */
  readonly stopAt: number | null;
  /** Time it has spent stopped so far, ms. */
  waited: number;
}

const LANE_Y = ROWS + 3;
const START_X = -8;
const END_X = COLS + 8;
const SPEED: Readonly<Record<VehicleKind, number>> = { taxi: 5, van: 6, bus: 3.5 };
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
    this.vehicles.push({ kind, x: START_X, y: LANE_Y, stopAt, waited: 0 });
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
    this.vehicles.push({ kind, x: START_X, y: LANE_Y + 1, stopAt: null, waited: 0 });
  }

  private move(v: Vehicle, dtMs: number): void {
    const stopping = v.stopAt !== null && v.x < v.stopAt + 0.05 && v.waited < STOP_MS;
    if (stopping && v.x >= v.stopAt! - 0.05) {
      v.waited += dtMs;
      return;
    }
    const near = v.stopAt !== null && v.waited < STOP_MS ? Math.max(0.25, Math.min(1, (v.stopAt - v.x) / 3)) : 1;
    v.x = Math.min(stopping ? v.stopAt! : Infinity, v.x + SPEED[v.kind] * near * (dtMs / 1000));
  }
}
