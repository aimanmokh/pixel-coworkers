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

export type GroundKind = 'grass' | 'paving' | 'sidewalk' | 'kerb' | 'road' | 'crossing';

function onApron(x: number, y: number): boolean {
  const ring = x >= BUILDING.x0 - 1 && x <= BUILDING.x1 + 1 && y >= BUILDING.y0 - 1 && y <= BUILDING.y1 + 1;
  return ring || (y > BUILDING.y1 && y < PAVEMENT.from && x >= FORECOURT.from && x <= FORECOURT.to);
}

/** What the ground is at tile (x, y) outside the building. */
export function groundKind(x: number, y: number): GroundKind {
  if (y >= PAVEMENT.from && y <= PAVEMENT.to) return 'sidewalk';
  if (y === KERB_Y) return 'kerb';
  if (y >= ROAD.from && y <= ROAD.to) return x >= CROSSING.from && x <= CROSSING.to ? 'crossing' : 'road';
  if (y >= FAR_PAVEMENT.from && y <= FAR_PAVEMENT.to) return 'sidewalk';
  return onApron(x, y) ? 'paving' : 'grass';
}

/** Street lamps every 8 tiles on the strip, clear of the crossing (tile x, tile y). */
export const LAMPS: readonly (readonly [number, number])[] = [-9, -1, 7, 15, 23, 31, 39, 47].map((x) => [x, STRIP_Y] as const);

/** The entrance sign, beside the forecourt path to the revolving door (x 20..21). */
export const SIGN = { x: 24, y: 30 } as const;

/** The bus shelter on the pavement, back to the building, open to the road (tiles). */
export const SHELTER = { x: 3, y: 32, w: 3, h: 1.5 } as const;
/** Where the bus stops: its front door level with the shelter (tile x of the bus's middle). */
export const BUS_STOP_X = SHELTER.x + SHELTER.w / 2 - 5;

export interface Tree {
  readonly x: number;
  readonly y: number;
  /** In a pavement tree pit (otherwise in grass). */
  readonly pit: boolean;
}

/** Trees beside the building, in pits at the ends of the street, and a tree line beyond the far hedge. */
export const TREES: readonly Tree[] = [
  { x: -5, y: KERB_Y, pit: true },
  { x: 44, y: KERB_Y, pit: true },
  { x: -4, y: 8, pit: false },
  { x: -5, y: 20, pit: false },
  { x: 46, y: 5, pit: false },
  { x: 45, y: 18, pit: false },
  ...[-16, -9, -2, 5, 12, 19, 26, 33, 40, 47, 54].map((x) => ({ x, y: HEDGE_Y + 2, pit: false })),
];

/** Bins and a bike rack grouped on the strip, by the shelter and the entrance. */
export const STREET_PROPS: readonly (readonly [name: string, x: number, y: number, frame: number])[] = [
  ['iso-bin-street', 6, STRIP_Y, 0],
  ['iso-bin-street', 24, STRIP_Y, 0],
  ['iso-bike-rack', 25, STRIP_Y, 1],
  ['iso-bike-rack', 26, STRIP_Y, 0],
];

/** Painter's order on the street: by foot y (the front edge of the footprint), then x. */
export function streetDepth(x: number, y: number, w: number, h: number): number {
  return (y + h) * 1000 + (x + w);
}

/** Whether something at tile (x, y) stands in front of the building on screen (drawn after it). */
export function inFrontOfBuilding(x: number, y: number): boolean {
  return y > BUILDING.y1 || x > BUILDING.x1;
}
