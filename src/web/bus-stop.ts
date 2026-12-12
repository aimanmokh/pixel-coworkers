import type { BusStop, Point } from './commute';
import { KERB_Y, SHELTER } from './street-layout';
import type { Traffic } from './traffic';

/**
 * The bus stop as the commute sees it, built on today's traffic.ts. At merge time this is the one
 * place to switch to the street's own "bus stopped, doors open" API and its stop tiles.
 */

/** Doors open a moment after the bus stops and close a moment before it pulls away (traffic STOP_MS is 2600). */
const DOORS_FROM_MS = 300;
const DOORS_UNTIL_MS = 2400;

const DOOR_X = SHELTER.x + SHELTER.w / 2;
/** The pavement line people walk along, just in front of the shelter. */
const WALK_Y = 33.6;
/** The forecourt path up to the revolving door (x 20..21) and the door tile's centre. */
const PATH_X = 20.5;

/** Under the shelter first, then along the pavement away from the door path. */
const QUEUE: readonly Point[] = [
  { x: SHELTER.x + 0.6, y: SHELTER.y + 0.9 },
  { x: SHELTER.x + 1.5, y: SHELTER.y + 0.9 },
  { x: SHELTER.x + 2.4, y: SHELTER.y + 0.9 },
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ x: SHELTER.x + SHELTER.w + 0.6 + i * 0.8, y: WALK_Y - 0.2 })),
];

const ROUTE: readonly Point[] = [
  { x: DOOR_X + 3, y: WALK_Y },
  { x: PATH_X, y: WALK_Y },
  { x: PATH_X, y: 29.2 },
  { x: PATH_X, y: 28.5 },
];

export function trafficBusStop(traffic: Traffic): BusStop {
  return {
    doorsOpen: () =>
      traffic.vehicles.some((v) => v.kind === 'bus' && v.stopAt !== null && Math.abs(v.x - v.stopAt) < 0.06 && v.waited >= DOORS_FROM_MS && v.waited < DOORS_UNTIL_MS),
    call: () => traffic.call('bus', 0),
    door: { x: DOOR_X, y: KERB_Y + 0.4 },
    queue: QUEUE,
    route: ROUTE,
  };
}
