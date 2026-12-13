import { onPlanApplied } from '../core/building';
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

/** One place every stride, from the front door back along the bus. */
const STRIDE = 0.9;
const PLACES = 24;
/** Nobody waits this close to a post or a bin on the kerb (tiles, centre to centre). */
const CLEAR_OF_PROPS = 0.65;

/** Middles of the things standing on the kerb strip, the trees in their pits included. */
function kerbProps(): number[] {
  return [...LAMPS, ...STREET_PROPS.map(([, x, y]) => [x, y] as const), ...BEACONS, ...TREES.filter((t) => t.pit).map((t) => [t.x, t.y] as const)]
    .filter(([, y]) => y === KERB_Y)
    .map(([x]) => x + 0.5);
}

/** Places along the kerb from the front door back, skipping any too close to a post or a bin. */
function kerbLine(front: Point): Point[] {
  const props = kerbProps();
  const out: Point[] = [];
  for (let x = front.x; out.length < PLACES; x -= STRIDE) {
    if (props.every((p) => Math.abs(p - x) >= CLEAR_OF_PROPS)) out.push({ x, y: front.y });
  }
  return out;
}

/** Off the bus, across the pavement just past the shelter, then along the forecourt to the door. */
function routeFrom(front: Point): Point[] {
  /** The way along the pavement to and from the office, in its middle. */
  const walkY = PAVEMENT.to;
  /** Where the walk steps up off the pavement onto the forecourt: just inside its corner (lawn lies between it and the shelter). */
  const upX = FORECOURT.from + 1.2;
  /** Along the forecourt, a stride out from the glazing. */
  const forecourtY = BUILDING.y1 + 2.5;
  /** The forecourt path up to the revolving door (its first tile's centre). */
  const pathX = DOOR_X + 0.5;
  return [
    { x: front.x + 0.8, y: walkY },
    { x: upX, y: walkY },
    { x: upX, y: forecourtY },
    { x: pathX, y: forecourtY },
    { x: pathX, y: BUILDING.y1 + 1.2 },
    { x: pathX, y: BUILDING.y1 + 0.5 },
  ];
}

interface StopPlaces {
  readonly door: Point;
  readonly doors: readonly Point[];
  readonly queue: readonly Point[];
  readonly route: readonly Point[];
}

/** The stop's places, from the street as it is laid out now (re-derived whenever the office is). */
function placesNow(): StopPlaces {
  const [x, y] = BUS_STOP_KERB[BUS_STOP_KERB.length - 1]!;
  const door = { x, y };
  return { door, doors: BUS_STOP_KERB.map(([dx, dy]) => ({ x: dx, y: dy })), queue: kerbLine(door), route: routeFrom(door) };
}

let places = placesNow();
onPlanApplied(() => {
  places = placesNow();
});

export function trafficBusStop(traffic: Traffic): BusStop {
  return {
    doorsOpen: () => {
      const bus = traffic.busAtStop();
      return bus !== null && doorsOpen(bus);
    },
    call: () => traffic.call('bus', BUS_STOP_X),
    get door() {
      return places.door;
    },
    get doors() {
      return places.doors;
    },
    get queue() {
      return places.queue;
    },
    get route() {
      return places.route;
    },
  };
}
