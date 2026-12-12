import { BUS_STOP_KERB, BUS_STOP_X } from '../street-layout';
import { doorsOpen, isStopped, VEHICLE_SIZE, type Vehicle } from '../traffic';
import type { StreetView, VehicleView } from './types';

/**
 * The seam between the civilians and the Street side (vehicles, the shelter, bus doors).
 *
 * The Street side gives civilians a `StreetView` every tick: each vehicle's middle, size and
 * speed, and the bus at the stop with whether its doors are open and the kerb points by its doors.
 * Civilians give back `crossingOccupied()`: true while anyone waits at the kerb of the zebra or is
 * on it, so traffic waits at the give-way line (`traffic.crossingOccupied`); and `boarding()`:
 * passengers stepping onto the bus, so it keeps its doors open (`traffic.holdBus`) until they are
 * aboard. `TrafficView` reads the view straight off traffic.ts.
 */

export interface CivilianSignals {
  crossingOccupied(): boolean;
  boarding(): number;
}

export class TrafficView {
  read(vehicles: readonly Vehicle[]): StreetView {
    const views: VehicleView[] = vehicles.map((v) => {
      const [len, wide] = VEHICLE_SIZE[v.kind];
      return { kind: v.kind, x: v.x, y: v.y, len, wide, speed: v.speed };
    });
    const bus = vehicles.find((v) => v.kind === 'bus' && v.stopAt === BUS_STOP_X && isStopped(v));
    return { vehicles: views, bus: bus ? { doorsOpen: doorsOpen(bus), doors: BUS_STOP_KERB } : null };
  }
}
