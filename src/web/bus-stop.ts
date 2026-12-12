import type { BusStop, Point } from './commute';
import { BUS_STOP_KERB, BUS_STOP_X, SHELTER } from './street-layout';
import { doorsOpen, type Traffic } from './traffic';

/**
 * The bus stop as the commute sees it, on the street's own API: the bus standing at the stop with
 * its doors open, and the kerb point by its front door. Hires queue along the pavement beyond the
 * shelter, past the spots the passers-by use (npc/bus-queue), so the two never stand on each other.
 */

const [FRONT_X, FRONT_Y] = BUS_STOP_KERB[BUS_STOP_KERB.length - 1]!;
/** The pavement line people walk along, in front of the shelter. */
const WALK_Y = 33.6;
/** The forecourt path up to the revolving door (x 20..21) and the door tile's centre. */
const PATH_X = 20.5;
/** Hires wait beyond the civilians' two places past the shelter. */
const QUEUE_FROM = SHELTER.x + SHELTER.w + 2.2;

const QUEUE: readonly Point[] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: QUEUE_FROM + i * 0.8, y: WALK_Y - 0.2 }));

const ROUTE: readonly Point[] = [
  { x: FRONT_X + 2, y: WALK_Y },
  { x: PATH_X, y: WALK_Y },
  { x: PATH_X, y: 29.2 },
  { x: PATH_X, y: 28.5 },
];

export function trafficBusStop(traffic: Traffic): BusStop {
  return {
    doorsOpen: () => {
      const bus = traffic.busAtStop();
      return bus !== null && doorsOpen(bus);
    },
    call: () => traffic.call('bus', BUS_STOP_X),
    door: { x: FRONT_X, y: FRONT_Y },
    queue: QUEUE,
    route: ROUTE,
  };
}
