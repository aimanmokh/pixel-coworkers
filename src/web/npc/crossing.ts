import { onPlanApplied } from '../../core/building';
import { CENTRE_LINE_Y, CROSSING, FAR_PAVEMENT, KERB_Y, ROAD } from '../street-layout';
import { GIVE_WAY_X } from '../traffic';
import type { Mode, VehicleView } from './types';

/**
 * The zebra protocol: walk to the kerb, wait and look both ways (at least LOOK_MS, turning each
 * way), cross only when no moving vehicle is about to reach the stripes (a vehicle that has
 * stopped for us is fine), then walk straight over. While anyone waits at the kerb or is on the
 * stripes the crossing is occupied, so traffic that reads `crossingOccupied` stops for them.
 */

/** Minimum time at the kerb, looking left and right. */
export const LOOK_MS = 1600;
/** How long each look lasts before turning the other way. */
export const LOOK_TURN_MS = 650;
/** Seconds of warning a walker wants before a car reaches the stripes. */
const WARNING_S = 3.2;
/** Never start when a moving car is closer than this (tiles), whatever its speed. */
const MIN_GAP = 4;

/** Everything here measured from the street or the building, worked out again whenever the office is (onPlanApplied). */
function derive() {
  const STRIPES = { from: CROSSING.from - 0.3, to: CROSSING.to + 1.3 } as const;
  return { STRIPES };
}

let { STRIPES } = derive();
onPlanApplied(() => ({ STRIPES } = derive()));

/** Whether a vehicle is on, or about to drive onto, the stripes. */
export function threatens(v: VehicleView): boolean {
  const front = v.x + v.len / 2;
  const rear = v.x - v.len / 2;
  const onStripes = front > STRIPES.from && rear < STRIPES.to;
  if (onStripes) return true;
  if (v.speed <= 0.05) return false;
  const gap = STRIPES.from - front;
  return gap >= 0 && (gap < MIN_GAP || gap / v.speed < WARNING_S);
}

/** Safe to step onto the zebra now. */
export const safeToCross = (vehicles: readonly VehicleView[]): boolean => !vehicles.some(threatens);

/** On the zebra or stepping onto it (tiles): on the stripes, or on either kerb at their end. The boss and the dog hold the traffic there. */
export function atZebra(p: { readonly x: number; readonly y: number }): boolean {
  return p.x >= CROSSING.from && p.x < CROSSING.to + 1 && p.y >= KERB_Y && p.y < FAR_PAVEMENT.from + 1;
}

/** Out on the road itself, past the kerb. */
export const onStripes = (p: { readonly y: number }): boolean => p.y >= ROAD.from - 0.3 && p.y < ROAD.to + 1.3;

/** Whether tile (x, y) is on the zebra in a lane a vehicle is already driving over: past the give-way line it no longer stops. */
export function laneShut(vehicles: readonly VehicleView[], x: number, y: number): boolean {
  if (x < CROSSING.from || x > CROSSING.to || y < ROAD.from || y > ROAD.to) return false;
  const near = y < CENTRE_LINE_Y;
  return vehicles.some((v) => v.y < CENTRE_LINE_Y === near && v.x + v.len / 2 > GIVE_WAY_X + 0.01 && v.x - v.len / 2 < CROSSING.to + 1);
}

/** Modes in which a civilian holds the crossing. */
export const HOLDS_CROSSING: ReadonlySet<Mode> = new Set<Mode>(['kerb', 'cross']);

/** Whether anyone is waiting at the kerb or on the stripes. */
export const crossingOccupied = (modes: Iterable<Mode>): boolean => {
  for (const m of modes) if (HOLDS_CROSSING.has(m)) return true;
  return false;
};

/** Which way someone at the kerb is looking, t ms after they got there: alternating, left first. */
export const lookingWay = (t: number): 'left' | 'right' => (Math.floor(t / LOOK_TURN_MS) % 2 === 0 ? 'left' : 'right');

/** Ready to cross: looked both ways long enough and the road is clear. */
export const readyToCross = (waitedMs: number, vehicles: readonly VehicleView[]): boolean => waitedMs >= LOOK_MS && safeToCross(vehicles);
