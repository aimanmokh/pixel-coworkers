import { SHELTER } from '../street-layout';
import { VEHICLE_SIZE, type Vehicle } from '../traffic';
import type { StreetView, VehicleView } from './types';

/**
 * The seam between the civilians and the Street side (vehicles, the shelter, bus doors).
 *
 * The Street side gives civilians a `StreetView` every tick: each vehicle's middle, size and
 * speed, and the bus at the stop with whether its doors are open and where its door is. Civilians
 * give back `crossingOccupied()`: true while anyone waits at the kerb of the zebra or is on it, so
 * traffic stops short of the stripes; and `boarding()`: passengers stepping onto the bus, so it
 * keeps its doors open until they are aboard.
 *
 * Until the Street side exposes that itself, `TrafficView` reads it off traffic.ts: speeds from how
 * far each vehicle moved since the last tick, and the bus's doors open while it stands at its stop.
 */

export interface CivilianSignals {
  crossingOccupied(): boolean;
  boarding(): number;
}

/** The bus's front door, level with the middle of the shelter (street-layout: BUS_STOP_X). */
export const BUS_DOOR_X = SHELTER.x + SHELTER.w / 2;
/** traffic.ts holds a stopped vehicle for STOP_MS (2600): doors open a moment after it halts, close before it leaves. */
const DOORS = { open: 300, close: 2300 } as const;

export class TrafficView {
  private readonly lastX = new WeakMap<Vehicle, number>();

  read(vehicles: readonly Vehicle[], dtMs: number): StreetView {
    const views: VehicleView[] = vehicles.map((v) => {
      const before = this.lastX.get(v) ?? v.x;
      this.lastX.set(v, v.x);
      const [len, wide] = VEHICLE_SIZE[v.kind];
      return { kind: v.kind, x: v.x, y: v.y, len, wide, speed: dtMs > 0 ? Math.max(0, ((v.x - before) * 1000) / dtMs) : 0 };
    });
    const bus = vehicles.find((v) => v.kind === 'bus' && v.stopAt !== null && Math.abs(v.x - v.stopAt) < 0.06 && v.waited > 0);
    return { vehicles: views, bus: bus ? { doorsOpen: bus.waited >= DOORS.open && bus.waited < DOORS.close, doorX: BUS_DOOR_X } : null };
  }
}
