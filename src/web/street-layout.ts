import { MAIN_SHELL } from '../core/floors/main';
import { COLS, ROWS, type Rect } from '../core/office';
import { SITE_PATHS, SITE_TREES } from './site-garden';

/**
 * The site and street in front of the office, to one scale (1 tile = 1 m, see scale-spec): a paved
 * apron round the building and a forecourt across its glazed front, a 2 m pavement, the kerb row
 * (the street-furniture strip, half a tile from the road), two 3 m lanes with a zebra crossing at
 * the door, the far pavement and a hedge, then lawn and a tree line; the open lawn beside the
 * building is a small garden (site-garden). Pure data, so the drawing and the tests read the same
 * plan.
 *
 * Everything is worked out from the building's footprint and its street door (floors/main.ts):
 * the street runs along the footprint's front edge, the crossing lines up with the door, and the
 * street furniture keeps the same distances from the door and the front as it always has.
 */

/** The building's footprint as tile bounds, inclusive (floors/main.ts). */
function bounds(rects: readonly Rect[]): { x0: number; y0: number; x1: number; y1: number } {
  return {
    x0: Math.min(...rects.map((r) => r.x)),
    y0: Math.min(...rects.map((r) => r.y)),
    x1: Math.max(...rects.map((r) => r.x + r.w - 1)),
    y1: Math.max(...rects.map((r) => r.y + r.h - 1)),
  };
}

export const BUILDING = bounds(MAIN_SHELL.outline);
/** The street door's first tile (it is two tiles wide); the middle of the front when the plan has none. */
export const DOOR_X = MAIN_SHELL.entrance?.x ?? Math.floor((BUILDING.x0 + BUILDING.x1) / 2);
/** The door's middle, where the path to it runs. */
export const DOOR_MID = DOOR_X + 1;
/** How far the street runs each way past the building, so its ends never show at any zoom. */
export const STREET = { from: BUILDING.x0 - 40, to: BUILDING.x1 + 40 } as const;

/** Paving across the whole glazed front, from the building to the pavement. */
export const FORECOURT = { from: BUILDING.x0 - 1, to: BUILDING.x1 + 1 } as const;
export const PAVEMENT = { from: BUILDING.y1 + 4, to: BUILDING.y1 + 5 } as const;
/** The kerb row: its +y edge is the road's edge; street furniture stands on it. */
export const KERB_Y = PAVEMENT.to + 1;
export const STRIP_Y = KERB_Y;
export const ROAD = { from: KERB_Y + 1, to: KERB_Y + 6 } as const;
/** The lane line between the two 3 m lanes. */
export const CENTRE_LINE_Y = ROAD.from + 3;
export const NEAR_LANE_Y = ROAD.from + 1.5;
export const FAR_LANE_Y = ROAD.from + 4.5;
export const FAR_PAVEMENT = { from: ROAD.to + 1, to: ROAD.to + 2 } as const;
export const HEDGE_Y = FAR_PAVEMENT.to + 1;
/** The zebra crossing, in line with the revolving door. */
export const CROSSING = { from: DOOR_X - 1, to: DOOR_X + 2 } as const;
/** Where nothing may stop: the crossing and 3 m either side of it (tile x, ends exclusive). */
export const NO_STOPPING = { from: CROSSING.from - 3, to: CROSSING.to + 4 } as const;
/** Civilians never stop here: the door, the path to it and the crossing (tile x, open interval). */
export const KEEP_CLEAR = { from: DOOR_X - 4.5, to: DOOR_X + 4.5 } as const;

export type GroundKind = 'grass' | 'paving' | 'sidewalk' | 'kerb' | 'kerb-far' | 'road' | 'crossing';

/**
 * The bus shelter at the back of the pavement past the building's left corner, back to the lawn,
 * open to the road (tiles). Far enough out that a strip of lawn separates its paved pad from the
 * building's apron, so the two never read as one paved blob (FRONT-04).
 */
export const SHELTER = { x: BUILDING.x0 - 9, y: PAVEMENT.from - 1.5, w: 3, h: 1.5 } as const;
/** The shelter's paved pad, a tile wider than the shelter each side (tile x, end exclusive). */
export const SHELTER_PAD = { from: SHELTER.x - 1, to: SHELTER.x + SHELTER.w + 1 } as const;

/** The footpath from the crossing through the far hedge into the park (tile x). */
const PARK_PATH = { from: DOOR_X, to: DOOR_X + 1 } as const;

/** Whether the far hedge is open at tile x (the footpath from the crossing). */
export function hedgeGap(x: number): boolean {
  return x >= PARK_PATH.from && x <= PARK_PATH.to;
}

function onApron(x: number, y: number): boolean {
  const ring = x >= BUILDING.x0 - 1 && x <= BUILDING.x1 + 1 && y >= BUILDING.y0 - 1 && y <= BUILDING.y1 + 1;
  const forecourt = y > BUILDING.y1 && y < PAVEMENT.from && x >= FORECOURT.from && x <= FORECOURT.to;
  const shelterPad = y >= Math.floor(SHELTER.y) && y < PAVEMENT.from && x >= SHELTER_PAD.from && x < SHELTER_PAD.to;
  return ring || forecourt || shelterPad || (y >= HEDGE_Y && hedgeGap(x)) || onSitePath(x, y);
}

const onSitePath = (x: number, y: number): boolean => SITE_PATHS.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);

/** What the ground is at tile (x, y) outside the building. */
export function groundKind(x: number, y: number): GroundKind {
  if (y >= PAVEMENT.from && y <= PAVEMENT.to) return 'sidewalk';
  if (y === KERB_Y) return 'kerb';
  if (y >= ROAD.from && y <= ROAD.to) return x >= CROSSING.from && x <= CROSSING.to ? 'crossing' : 'road';
  if (y === FAR_PAVEMENT.from) return 'kerb-far';
  if (y > FAR_PAVEMENT.from && y <= FAR_PAVEMENT.to) return 'sidewalk';
  return onApron(x, y) ? 'paving' : 'grass';
}

export type TileEdge = '-x' | '+x' | '-y' | '+y';

const NEIGHBOUR: Readonly<Record<TileEdge, readonly [number, number]>> = { '-x': [-1, 0], '+x': [1, 0], '-y': [0, -1], '+y': [0, 1] };

/** The edges of paved tile (x, y) that border the lawn, where a concrete edging is laid (FRONT-03); none for other ground. */
export function lawnEdges(x: number, y: number): TileEdge[] {
  if (groundKind(x, y) !== 'paving') return [];
  return (Object.keys(NEIGHBOUR) as TileEdge[]).filter((e) => groundKind(x + NEIGHBOUR[e][0], y + NEIGHBOUR[e][1]) === 'grass');
}

/** The top of a street lamp above the ground, px (scripts/gen-street-sprites.ts draws it to this). */
export const LAMP_TOP_PX = 80;
/** Lamps stand this far apart along the kerb. */
const LAMP_SPAN = 8;
/** The bike racks and the bin beyond them, on the kerb past the crossing's far beacon. */
const RACKS_FROM = CROSSING.to + 2;
/**
 * The entrance sign, beside the forecourt path to the revolving door: a tile further out than the
 * umbrella stand inside the glazing, so on screen the two never line up into one post (FRONT-13).
 */
export const SIGN = { x: DOOR_X + 5, y: BUILDING.y1 + 2 } as const;

/**
 * Where the bus stops (tile x of the bus's middle): its middle door by the shelter's open end, its
 * front door out by the lawn strip. The fit view takes the bus in, so this stays where it always
 * was: further out, the whole picture would shrink a zoom step.
 */
export const BUS_STOP_X = SHELTER.x + 0.5;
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

/**
 * On the strip: the bus-stop flag just ahead of where the bus's front door stops, a bin between the
 * bus doors by the shelter, and one past the bike racks at the forecourt's edge.
 */
export const STREET_PROPS: readonly (readonly [name: string, x: number, y: number, frame: number])[] = [
  ['iso-bus-flag', Math.floor(BUS_STOP_X + BUS_DOOR_OFFSETS[1]) + 1, STRIP_Y, 0],
  ['iso-bin-street', Math.floor(BUS_STOP_X + 2.5), STRIP_Y, 0],
  ['iso-bin-street', RACKS_FROM + 4, STRIP_Y, 0],
];

/** The bus bay painted in the near lane where the bus stops (tile x, with a tapered end each side). */
export const BUS_BAY = { from: Math.floor(BUS_STOP_X - 7), to: Math.ceil(BUS_STOP_X + 7) } as const;

/** Dropped kerbs with tactile paving where the crossing meets each pavement (tiles). */
export const TACTILE: readonly (readonly [number, number])[] = [KERB_Y, FAR_PAVEMENT.from].flatMap((y) =>
  Array.from({ length: CROSSING.to - CROSSING.from + 1 }, (_, i) => [CROSSING.from + i, y] as const),
);
/**
 * Belisha beacons: one on each pavement at the far end of the crossing (a lamp stands at the near
 * end), so the far one never stands in front of traffic waiting at the give-way line.
 */
export const BEACONS: readonly (readonly [number, number])[] = [
  [CROSSING.to + 1, STRIP_Y],
  [CROSSING.to + 1, FAR_PAVEMENT.from],
];
/** Bike rack stands on the strip by the entrance: one bike each for the leads in today. */
export const BIKE_RACKS: readonly number[] = [0, 1, 2, 3].map((i) => RACKS_FROM + i);

/** Kerb tiles a lamp may not take: the bus doors (and a tile either side), the bike racks, the beacon and the bins. */
function kerbTaken(x: number): boolean {
  const nearDoor = BUS_STOP_KERB.some(([dx]) => Math.abs(x + 0.5 - dx) < 2);
  return nearDoor || BIKE_RACKS.includes(x) || BEACONS.some(([bx, by]) => by === STRIP_Y && bx === x) || STREET_PROPS.some(([, bx]) => bx === x);
}

/**
 * Street lamps on the kerb strip, their heads out over the near lane: 5 m pedestrian columns
 * (LAMP_TOP_PX), short enough that on screen a pole never reaches the building behind it (round 2:
 * no pole against the glazing or through a room). One at the near end of the crossing, then every
 * 8 tiles out along the street both ways; a slot that falls on the bus doors, the racks, a beacon
 * or a bin is left out (a longer span there), never squeezed in.
 */
/** Screen columns (x - y) a lawn edge x = X covers over rows [y0, y1), half a column wider each side. */
const edgeColumns = (X: number, y0: number, y1: number): readonly [number, number] => [X - y1 - 0.5, X - y0 + 0.5];

/**
 * Screen columns where a pole on the kerb would stand in front of the shelter's glass, or of the
 * edge where the shelter pad or the forecourt meets the lawn (a pole there reads as joining them).
 */
const POLE_BLOCKED: readonly (readonly [number, number])[] = [
  [SHELTER.x - (SHELTER.y + SHELTER.h) - 0.5, SHELTER.x + SHELTER.w - SHELTER.y + 0.5],
  edgeColumns(SHELTER_PAD.to, Math.floor(SHELTER.y), PAVEMENT.from),
  edgeColumns(FORECOURT.from, BUILDING.y1 + 1, PAVEMENT.from),
];

const poleBlocked = (x: number): boolean => POLE_BLOCKED.some(([a, b]) => x - STRIP_Y >= a && x - STRIP_Y <= b);

/** The picture's bottom edge in tiles of x + y (iso-proj FRAME_BOTTOM; a test keeps them in step). */
const PICTURE_BOTTOM = COLS + ROWS + 9;
/** Whether a lamp at kerb x stands inside the picture: past its bottom edge only the head would show, with no foot or pool (SITE-08). */
const inPicture = (x: number): boolean => x + 0.5 + STRIP_Y + 0.5 <= PICTURE_BOTTOM;

/**
 * Lamp columns from the near end of the crossing outward: left of it each lamp LAMP_SPAN past the
 * last, or the first free kerb tile beyond (never more than twice the span); right of it every
 * LAMP_SPAN, leaving out the racks.
 */
function lampColumns(): number[] {
  const near = CROSSING.from - 1;
  const out: number[] = [near];
  for (let last = near; ; ) {
    const next = Array.from({ length: LAMP_SPAN + 1 }, (_, k) => last - LAMP_SPAN - k).find((x) => !kerbTaken(x) && !poleBlocked(x));
    if (next === undefined || next < STREET.from) break;
    out.push(next);
    last = next;
  }
  for (let x = near + LAMP_SPAN; x <= STREET.to && inPicture(x); x += LAMP_SPAN) if (!kerbTaken(x) && !(x > CROSSING.to && x < RACKS_FROM + 5)) out.push(x);
  return out.sort((a, b) => a - b);
}

export const LAMPS: readonly (readonly [number, number])[] = lampColumns().map((x) => [x, STRIP_Y] as const);

export interface Tree {
  readonly x: number;
  readonly y: number;
  /** In a pavement tree pit (otherwise in grass). */
  readonly pit: boolean;
}

/** Trees beside the building on its left, in pits at the ends of the street, a tree line beyond the far hedge, and the garden's. */
export const TREES: readonly Tree[] = [
  { x: DOOR_X - 32, y: KERB_Y, pit: true },
  { x: DOOR_X + 28, y: KERB_Y, pit: true },
  // Well out on the left lawn: closer in, a tree's foot hides behind the tall left wall and only its
  // trunk shows, rising from the wall top like a pole on the roof (FRONT-01).
  { x: BUILDING.x0 - 9, y: BUILDING.y0 + 16, pit: false },
  { x: BUILDING.x0 - 11, y: BUILDING.y0 + 26, pit: false },
  { x: BUILDING.x0 - 9, y: BUILDING.y0 + 34, pit: false },
  // The far tree line leaves a gap where, on screen, it would stand in front of the crossing or of the
  // traffic queueing in the far lane at the give-way line (a van then looked parked in the trees).
  ...[-36, -29, 16, 23, 30, 37].map((dx) => ({ x: DOOR_X + dx, y: HEDGE_Y + 2, pit: false })),
  ...SITE_TREES,
];

/** Painter's order on the street: by foot y (the front edge of the footprint), then x. */
export function streetDepth(x: number, y: number, w: number, h: number): number {
  return (y + h) * 1000 + (x + w);
}

/** Whether something at tile (x, y) stands in front of the building on screen (drawn after it). */
export function inFrontOfBuilding(x: number, y: number): boolean {
  return y > BUILDING.y1 || x > BUILDING.x1;
}
