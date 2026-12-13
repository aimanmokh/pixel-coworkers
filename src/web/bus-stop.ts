import type { BusStop, Point } from './commute';
import { BEACONS, BUILDING, BUS_STOP_KERB, BUS_STOP_X, DOOR_X, FORECOURT, KERB_Y, LAMPS, PAVEMENT, STREET_PROPS, TREES } from './street-layout';
import { doorsOpen, type Traffic } from './traffic';

/**
 * The bus stop as the commute sees it, on the street's own API: the bus standing at the stop with
 * its doors open, and the kerb points by its doors. Helpers going home line up along the kerb in
 * front of the shelter, from the bus's front door back past its middle door, a stride apart and
 * clear of the lamp posts, bins and tree pits on the kerb (the passers-by wait under and beside the shelter,
 * npc/bus-queue, so the two never stand on each other, and the pavement stays free for walkers).
 * They walk the pavement as far as the forecourt's corner and the forecourt to and from the door, so
 * they only share the pavement with passers-by for a few steps, and step out to their place.
 */

const DOORS: readonly Point[] = BUS_STOP_KERB.map(([x, y]) => ({ x, y }));
const [FRONT_X, FRONT_Y] = BUS_STOP_KERB[BUS_STOP_KERB.length - 1]!;
/** The way along the pavement to and from the office, in its middle. */
const WALK_Y = PAVEMENT.to;
/** One place every stride, from the front door back along the bus. */
const STRIDE = 0.9;
const PLACES = 24;
/** Nobody waits this close to a post or a bin on the kerb (tiles, centre to centre). */
const CLEAR_OF_PROPS = 0.65;
/** Middles of the things standing on the kerb strip, the trees in their pits included. */
const KERB_PROPS: readonly number[] = [...LAMPS, ...STREET_PROPS.map(([, x, y]) => [x, y] as const), ...BEACONS, ...TREES.filter((t) => t.pit).map((t) => [t.x, t.y] as const)]
  .filter(([, y]) => y === KERB_Y)
  .map(([x]) => x + 0.5);
/** The forecourt path up to the revolving door (its first tile's centre). */
const PATH_X = DOOR_X + 0.5;

/** Places along the kerb from the front door back, skipping any too close to a post or a bin. */
function kerbLine(): Point[] {
  const out: Point[] = [];
  for (let x = FRONT_X; out.length < PLACES; x -= STRIDE) {
    if (KERB_PROPS.every((p) => Math.abs(p - x) >= CLEAR_OF_PROPS)) out.push({ x, y: FRONT_Y });
  }
  return out;
}

const QUEUE: readonly Point[] = kerbLine();

/** Where the walk steps up off the pavement onto the forecourt: just inside its corner (lawn lies between it and the shelter). */
const UP_X = FORECOURT.from + 1.2;
/** Along the forecourt, a stride out from the glazing. */
const FORECOURT_Y = BUILDING.y1 + 2.5;

/** Off the bus, across the pavement just past the shelter, then along the forecourt to the door. */
const ROUTE: readonly Point[] = [
  { x: FRONT_X + 0.8, y: WALK_Y },
  { x: UP_X, y: WALK_Y },
  { x: UP_X, y: FORECOURT_Y },
  { x: PATH_X, y: FORECOURT_Y },
  { x: PATH_X, y: BUILDING.y1 + 1.2 },
  { x: PATH_X, y: BUILDING.y1 + 0.5 },
];

export function trafficBusStop(traffic: Traffic): BusStop {
  return {
    doorsOpen: () => {
      const bus = traffic.busAtStop();
      return bus !== null && doorsOpen(bus);
    },
    call: () => traffic.call('bus', BUS_STOP_X),
    door: { x: FRONT_X, y: FRONT_Y },
    doors: DOORS,
    queue: QUEUE,
    route: ROUTE,
  };
}
