/**
 * The site and street in front of the office, to one scale (1 tile = 1 m across, see scale-spec):
 * a paved apron round the building and a forecourt in front of the entrance, a 2 m pavement, the
 * kerb row (the street-furniture strip, half a tile from the road), two 3 m lanes with a zebra
 * crossing at the door, the far pavement and a hedge, then lawn and a tree line. Pure data, so the
 * drawing and the tests read the same plan.
 */

/** The building's footprint, x 1..40, y 2..28 (floors/main.ts). */
const BUILDING = { x0: 1, y0: 2, x1: 40, y1: 28 } as const;

export const FORECOURT = { from: 12, to: 28 } as const;
export const PAVEMENT = { from: 32, to: 33 } as const;
/** The kerb row: its +y edge is the road's edge; street furniture stands on it. */
export const KERB_Y = 34;
export const STRIP_Y = KERB_Y;
export const ROAD = { from: 35, to: 40 } as const;
/** The lane line between the two 3 m lanes. */
export const CENTRE_LINE_Y = 38;
export const NEAR_LANE_Y = ROAD.from + 1.5;
export const FAR_LANE_Y = ROAD.from + 4.5;
export const FAR_PAVEMENT = { from: 41, to: 42 } as const;
export const HEDGE_Y = 43;
/** The zebra crossing, in line with the revolving door (x 20..21). */
export const CROSSING = { from: 19, to: 22 } as const;
/** Where nothing may stop: the crossing and 3 m either side of it (tile x, ends exclusive). */
export const NO_STOPPING = { from: CROSSING.from - 3, to: CROSSING.to + 4 } as const;

export type GroundKind = 'grass' | 'paving' | 'sidewalk' | 'kerb' | 'kerb-far' | 'road' | 'crossing';

/** The bus shelter at the back of the pavement, back to the building, open to the road (tiles). */
export const SHELTER = { x: 9, y: 30.5, w: 3, h: 1.5 } as const;

/** The footpath from the crossing through the far hedge into the park (tile x). */
const PARK_PATH = { from: 20, to: 21 } as const;

/** Whether the far hedge is open at tile x (the footpath from the crossing). */
export function hedgeGap(x: number): boolean {
  return x >= PARK_PATH.from && x <= PARK_PATH.to;
}

function onApron(x: number, y: number): boolean {
  const ring = x >= BUILDING.x0 - 1 && x <= BUILDING.x1 + 1 && y >= BUILDING.y0 - 1 && y <= BUILDING.y1 + 1;
  const forecourt = y > BUILDING.y1 && y < PAVEMENT.from && x >= FORECOURT.from && x <= FORECOURT.to;
  const shelterPad = y >= Math.floor(SHELTER.y) && y < PAVEMENT.from && x >= SHELTER.x - 1 && x < SHELTER.x + SHELTER.w + 1;
  return ring || forecourt || shelterPad || (y >= HEDGE_Y && hedgeGap(x));
}

/** What the ground is at tile (x, y) outside the building. */
export function groundKind(x: number, y: number): GroundKind {
  if (y >= PAVEMENT.from && y <= PAVEMENT.to) return 'sidewalk';
  if (y === KERB_Y) return 'kerb';
  if (y >= ROAD.from && y <= ROAD.to) return x >= CROSSING.from && x <= CROSSING.to ? 'crossing' : 'road';
  if (y === FAR_PAVEMENT.from) return 'kerb-far';
  if (y > FAR_PAVEMENT.from && y <= FAR_PAVEMENT.to) return 'sidewalk';
  return onApron(x, y) ? 'paving' : 'grass';
}

/**
 * Street lamps on the kerb strip, their heads out over the near lane: 5 m pedestrian columns
 * (LAMP_TOP_PX), short enough that on screen a pole never reaches the building behind it (round 2:
 * no pole against the glazing or through the studio). Every 8 tiles, with a longer span past the
 * bus doors, and one at the near end of the crossing; clear of the bike racks, beacons and bins.
 */
export const LAMPS: readonly (readonly [number, number])[] = [-14, -6, 2, 18, 30, 38, 46, 54].map((x) => [x, STRIP_Y] as const);
/** The top of a street lamp above the ground, px (scripts/gen-street-sprites.ts draws it to this). */
export const LAMP_TOP_PX = 80;

/** The entrance sign, beside the forecourt path to the revolving door (x 20..21). */
export const SIGN = { x: 24, y: 30 } as const;

/** Where the bus stops: its front door level with the shelter (tile x of the bus's middle). */
export const BUS_STOP_X = SHELTER.x + SHELTER.w / 2 - 5;
/** The bus's two doors as offsets from its middle along x (the sprite: a middle door and a front door). */
export const BUS_DOOR_OFFSETS = [0, 5.2] as const;
/** Where people step on and off at the stop: on the kerb by each door (tile points). */
export const BUS_STOP_KERB: readonly (readonly [number, number])[] = BUS_DOOR_OFFSETS.map((dx) => [BUS_STOP_X + dx, KERB_Y + 0.3] as const);
/** Where people wait for the bus: under the shelter roof first, then beside it on the pad (tile points). */
export const BUS_STOP_WAIT: readonly (readonly [number, number])[] = [
  [SHELTER.x + 0.7, SHELTER.y + 1.1],
  [SHELTER.x + 1.5, SHELTER.y + 1.15],
  [SHELTER.x + 2.3, SHELTER.y + 1.1],
  [SHELTER.x + SHELTER.w + 0.5, SHELTER.y + 0.9],
  [SHELTER.x - 0.5, SHELTER.y + 0.9],
];

export interface Tree {
  readonly x: number;
  readonly y: number;
  /** In a pavement tree pit (otherwise in grass). */
  readonly pit: boolean;
}

/** Trees beside the building, in pits at the ends of the street, and a tree line beyond the far hedge. */
export const TREES: readonly Tree[] = [
  { x: -12, y: KERB_Y, pit: true },
  { x: 48, y: KERB_Y, pit: true },
  { x: -3, y: 13, pit: false },
  { x: -5, y: 20, pit: false },
  { x: 46, y: 5, pit: false },
  { x: 47, y: 19, pit: false },
  // The far tree line leaves a gap where, on screen, it would stand in front of the crossing or of the
  // traffic queueing in the far lane at the give-way line (a van then looked parked in the trees).
  ...[-16, -9, 36, 43, 50, 57].map((x) => ({ x, y: HEDGE_Y + 2, pit: false })),
];

/** Bins on the strip, by the shelter and at the forecourt's mouth. */
export const STREET_PROPS: readonly (readonly [name: string, x: number, y: number, frame: number])[] = [
  ['iso-bin-street', 8, STRIP_Y, 0],
  ['iso-bin-street', 28, STRIP_Y, 0],
];
/**
 * Belisha beacons: one on each pavement at the far end of the crossing (a lamp stands at the near
 * end), so the far one never stands in front of traffic waiting at the give-way line.
 */
export const BEACONS: readonly (readonly [number, number])[] = [
  [CROSSING.to + 1, STRIP_Y],
  [CROSSING.to + 1, FAR_PAVEMENT.from],
];
/** Bike rack stands on the strip by the entrance: one bike each for the leads in today. */
export const BIKE_RACKS: readonly number[] = [24, 25, 26, 27];

/** Painter's order on the street: by foot y (the front edge of the footprint), then x. */
export function streetDepth(x: number, y: number, w: number, h: number): number {
  return (y + h) * 1000 + (x + w);
}

/** Whether something at tile (x, y) stands in front of the building on screen (drawn after it). */
export function inFrontOfBuilding(x: number, y: number): boolean {
  return y > BUILDING.y1 || x > BUILDING.x1;
}
