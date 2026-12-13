import { FLOORS, onPlanApplied } from '../core/building';
import type { FloorPlan } from '../core/floorplan';
import { boundsOf, frameFor } from '../core/layout-doc/orient';
import type { Rect } from '../core/office';
import { SITE_PATHS, SITE_TREES, type SiteTree } from './site-garden';

/**
 * The site and street in front of the office, to one scale (1 tile = 1 m, see scale-spec): a paved
 * apron round the building and a forecourt across its glazed front, a 2 m pavement, the kerb row
 * (the street-furniture strip, half a tile from the road), two 3 m lanes with a zebra crossing at
 * the door, the far pavement and a hedge, then lawn and a tree line; the open lawn beside the
 * building is a small garden (site-garden). Pure data, so the drawing and the tests read the same
 * plan.
 *
 * Everything is worked out from the building's footprint and its street door, in the world frame
 * (the street is always on +y): the street runs along the footprint's front edge, the crossing
 * lines up with the door, and the street furniture keeps the same distances from the door and the
 * front as it always has. `streetFor` is pure; the exported values below are live bindings,
 * re-derived whenever the office is (onPlanApplied), so any footprint and orientation gets its own.
 */

export type Span = { readonly from: number; readonly to: number };
export type Bounds = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };
export type Point = readonly [number, number];

/** What the street is laid out from: the footprint and the street door. */
export type StreetSite = Pick<FloorPlan, 'outline' | 'entrance'>;
/** The garden's paved paths and trees (site-garden), so the ground and the tree list include them. */
export interface GardenRefs {
  readonly paths: readonly Rect[];
  readonly trees: readonly SiteTree[];
}

export interface Tree {
  readonly x: number;
  readonly y: number;
  /** In a pavement tree pit (otherwise in grass). */
  readonly pit: boolean;
}

/** The road and its paving, all from the footprint's bounds and the door's column. */
interface Road {
  readonly building: Bounds;
  readonly doorX: number;
  readonly street: Span;
  readonly forecourt: Span;
  readonly pavement: Span;
  readonly kerbY: number;
  readonly road: Span;
  readonly farPavement: Span;
  readonly hedgeY: number;
  readonly crossing: Span;
}

function roadOf(site: StreetSite): Road {
  const building = boundsOf(site.outline);
  const doorX = site.entrance?.x ?? Math.floor((building.x0 + building.x1) / 2);
  const pavement = { from: building.y1 + 4, to: building.y1 + 5 };
  const kerbY = pavement.to + 1;
  const road = { from: kerbY + 1, to: kerbY + 6 };
  const farPavement = { from: road.to + 1, to: road.to + 2 };
  return {
    building, doorX, pavement, kerbY, road, farPavement,
    street: { from: building.x0 - 40, to: building.x1 + 40 },
    forecourt: { from: building.x0 - 1, to: building.x1 + 1 },
    hedgeY: farPavement.to + 1,
    crossing: { from: doorX - 1, to: doorX + 2 },
  };
}

/** The bus shelter, its pad and the stop, placed from the building's left corner. */
interface BusStop {
  readonly shelter: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly shelterPad: Span;
  readonly busStopX: number;
  readonly kerb: readonly Point[];
  readonly wait: readonly Point[];
  readonly bay: Span;
}

/** The bus's two doors as offsets from its middle along x (the sprite: a middle door and a front door). */
export const BUS_DOOR_OFFSETS = [0, 5.2] as const;

function busStopOf(r: Road): BusStop {
  const shelter = { x: r.building.x0 - 9, y: r.pavement.from - 1.5, w: 3, h: 1.5 };
  const busStopX = shelter.x + 0.5;
  return {
    shelter,
    shelterPad: { from: shelter.x - 1, to: shelter.x + shelter.w + 1 },
    busStopX,
    kerb: BUS_DOOR_OFFSETS.map((dx) => [busStopX + dx, r.kerbY + 0.3] as const),
    wait: [
      [shelter.x + 0.7, shelter.y + 1.1],
      [shelter.x + 1.5, shelter.y + 1.15],
      [shelter.x + 2.3, shelter.y + 1.1],
      [shelter.x + shelter.w + 0.5, shelter.y + 0.9],
      [shelter.x - 0.5, shelter.y + 0.9],
    ],
    bay: { from: Math.floor(busStopX - 7), to: Math.ceil(busStopX + 7) },
  };
}

/** Street furniture on the kerb strip: the bus flag, bins, beacons, tactile paving and bike racks. */
interface Kerbside {
  readonly props: readonly (readonly [name: string, x: number, y: number, frame: number])[];
  readonly tactile: readonly Point[];
  readonly beacons: readonly Point[];
  readonly racks: readonly number[];
  readonly racksFrom: number;
}

function kerbsideOf(r: Road, bus: BusStop): Kerbside {
  const racksFrom = r.crossing.to + 2;
  return {
    racksFrom,
    props: [
      ['iso-bus-flag', Math.floor(bus.busStopX + BUS_DOOR_OFFSETS[1]) + 1, r.kerbY, 0],
      ['iso-bin-street', Math.floor(bus.busStopX + 2.5), r.kerbY, 0],
      ['iso-bin-street', racksFrom + 4, r.kerbY, 0],
    ],
    tactile: [r.kerbY, r.farPavement.from].flatMap((y) => Array.from({ length: r.crossing.to - r.crossing.from + 1 }, (_, i) => [r.crossing.from + i, y] as const)),
    beacons: [
      [r.crossing.to + 1, r.kerbY],
      [r.crossing.to + 1, r.farPavement.from],
    ],
    racks: [0, 1, 2, 3].map((i) => racksFrom + i),
  };
}

/** Lamps stand this far apart along the kerb. */
const LAMP_SPAN = 8;

/** Screen columns (x - y) a lawn edge x = X covers over rows [y0, y1), half a column wider each side. */
const edgeColumns = (X: number, y0: number, y1: number): readonly [number, number] => [X - y1 - 0.5, X - y0 + 0.5];

/**
 * Street lamps on the kerb strip, their heads out over the near lane: 5 m pedestrian columns
 * (LAMP_TOP_PX), short enough that on screen a pole never reaches the building behind it (round 2:
 * no pole against the glazing or through a room). One at the near end of the crossing, then every
 * 8 tiles out along the street both ways; a slot that falls on the bus doors, the racks, a beacon
 * or a bin is left out (a longer span there), never squeezed in. Left of the crossing each lamp is
 * LAMP_SPAN past the last, or the first free kerb tile beyond (never more than twice the span);
 * right of it every LAMP_SPAN, leaving out the racks, and only inside the picture: past its bottom
 * edge (x + y = cols + rows + 9, iso-proj) only the head would show, with no foot or pool (SITE-08).
 */
function lampsOf(r: Road, bus: BusStop, k: Kerbside): Point[] {
  const frame = frameFor(r.building);
  const pictureBottom = frame.cols + frame.rows + 9;
  const y = r.kerbY;
  const taken = (x: number): boolean =>
    bus.kerb.some(([dx]) => Math.abs(x + 0.5 - dx) < 2) || k.racks.includes(x) || k.beacons.some(([bx, by]) => by === y && bx === x) || k.props.some(([, bx]) => bx === x);
  // Screen columns where a pole would stand in front of the shelter's glass, or of the edge where the shelter pad or the forecourt meets the lawn.
  const s = bus.shelter;
  const blocked: (readonly [number, number])[] = [
    [s.x - (s.y + s.h) - 0.5, s.x + s.w - s.y + 0.5],
    edgeColumns(bus.shelterPad.to, Math.floor(s.y), r.pavement.from),
    edgeColumns(r.forecourt.from, r.building.y1 + 1, r.pavement.from),
  ];
  const poleBlocked = (x: number): boolean => blocked.some(([a, b]) => x - y >= a && x - y <= b);
  const near = r.crossing.from - 1;
  const out: number[] = [near];
  for (let last = near; ; ) {
    const next = Array.from({ length: LAMP_SPAN + 1 }, (_, j) => last - LAMP_SPAN - j).find((x) => !taken(x) && !poleBlocked(x));
    if (next === undefined || next < r.street.from) break;
    out.push(next);
    last = next;
  }
  for (let x = near + LAMP_SPAN; x <= r.street.to && x + 0.5 + y + 0.5 <= pictureBottom; x += LAMP_SPAN) if (!taken(x) && !(x > r.crossing.to && x < k.racksFrom + 5)) out.push(x);
  return out.sort((a, b) => a - b).map((x) => [x, y] as const);
}

/** Trees beside the building on its left (as far back as it runs), in pits at the ends of the street, a tree line beyond the far hedge, and the garden's. */
function treesOf(r: Road, garden: GardenRefs): Tree[] {
  const b = r.building;
  // Well out on the left lawn: closer in, a tree's foot hides behind the tall left wall and only its
  // trunk shows, rising from the wall top like a pole on the roof (FRONT-01).
  const left = [[9, 16], [11, 26], [9, 34]].map(([dx, dy]) => ({ x: b.x0 - dx!, y: b.y0 + dy!, pit: false })).filter((t) => t.y <= b.y1);
  return [
    { x: r.doorX - 32, y: r.kerbY, pit: true },
    { x: r.doorX + 28, y: r.kerbY, pit: true },
    ...left,
    // The far tree line leaves a gap where, on screen, it would stand in front of the crossing or of the
    // traffic queueing in the far lane at the give-way line (a van then looked parked in the trees).
    ...[-36, -29, 16, 23, 30, 37].map((dx) => ({ x: r.doorX + dx, y: r.hedgeY + 2, pit: false })),
    ...garden.trees,
  ];
}

export interface StreetLayout {
  readonly road: Road;
  readonly bus: BusStop;
  readonly kerbside: Kerbside;
  readonly lamps: readonly Point[];
  readonly trees: readonly Tree[];
  readonly gardenPaths: readonly Rect[];
}

/** The whole street for a building. Pure. */
export function streetFor(site: StreetSite, garden: GardenRefs): StreetLayout {
  const road = roadOf(site);
  const bus = busStopOf(road);
  const kerbside = kerbsideOf(road, bus);
  return { road, bus, kerbside, lamps: lampsOf(road, bus, kerbside), trees: treesOf(road, garden), gardenPaths: garden.paths };
}

/* ------------------------------------------------------------------ live values */

let layout: StreetLayout;

/** The building's footprint as tile bounds, inclusive. */
export let BUILDING: Bounds;
/** The street door's first tile (it is two tiles wide); the middle of the front when the plan has none. */
export let DOOR_X: number;
/** The door's middle, where the path to it runs. */
export let DOOR_MID: number;
/** How far the street runs each way past the building, so its ends never show at any zoom. */
export let STREET: Span;
/** Paving across the whole glazed front, from the building to the pavement. */
export let FORECOURT: Span;
export let PAVEMENT: Span;
/** The kerb row: its +y edge is the road's edge; street furniture stands on it. */
export let KERB_Y: number;
export let STRIP_Y: number;
export let ROAD: Span;
/** The lane line between the two 3 m lanes. */
export let CENTRE_LINE_Y: number;
export let NEAR_LANE_Y: number;
export let FAR_LANE_Y: number;
export let FAR_PAVEMENT: Span;
export let HEDGE_Y: number;
/** The zebra crossing, in line with the revolving door. */
export let CROSSING: Span;
/** Where nothing may stop: the crossing and 3 m either side of it (tile x, ends exclusive). */
export let NO_STOPPING: Span;
/** Civilians never stop here: the door, the path to it and the crossing (tile x, open interval). */
export let KEEP_CLEAR: Span;
/**
 * The bus shelter at the back of the pavement past the building's left corner, back to the lawn,
 * open to the road (tiles). Far enough out that a strip of lawn separates its paved pad from the
 * building's apron, so the two never read as one paved blob (FRONT-04).
 */
export let SHELTER: BusStop['shelter'];
/** The shelter's paved pad, a tile wider than the shelter each side (tile x, end exclusive). */
export let SHELTER_PAD: Span;
/**
 * The entrance sign, beside the forecourt path to the revolving door: a tile further out than the
 * umbrella stand inside the glazing, so on screen the two never line up into one post (FRONT-13).
 */
export let SIGN: { readonly x: number; readonly y: number };
/**
 * Where the bus stops (tile x of the bus's middle): its middle door by the shelter's open end, its
 * front door out by the lawn strip. The fit view takes the bus in.
 */
export let BUS_STOP_X: number;
/** Where people step on and off at the stop: on the kerb by each door (tile points). */
export let BUS_STOP_KERB: readonly Point[];
/** Where people wait for the bus: under the shelter roof first, then beside it on the pad (tile points). */
export let BUS_STOP_WAIT: readonly Point[];
/**
 * On the strip: the bus-stop flag just ahead of where the bus's front door stops, a bin between the
 * bus doors by the shelter, and one past the bike racks at the forecourt's edge.
 */
export let STREET_PROPS: Kerbside['props'];
/** The bus bay painted in the near lane where the bus stops (tile x, with a tapered end each side). */
export let BUS_BAY: Span;
/** Dropped kerbs with tactile paving where the crossing meets each pavement (tiles). */
export let TACTILE: readonly Point[];
/**
 * Belisha beacons: one on each pavement at the far end of the crossing (a lamp stands at the near
 * end), so the far one never stands in front of traffic waiting at the give-way line.
 */
export let BEACONS: readonly Point[];
/** Bike rack stands on the strip by the entrance: one bike each for the leads in today. */
export let BIKE_RACKS: readonly number[];
export let LAMPS: readonly Point[];
export let TREES: readonly Tree[];

function adoptRoad(r: Road): void {
  BUILDING = r.building;
  DOOR_X = r.doorX;
  DOOR_MID = r.doorX + 1;
  STREET = r.street;
  FORECOURT = r.forecourt;
  PAVEMENT = r.pavement;
  KERB_Y = r.kerbY;
  STRIP_Y = r.kerbY;
  ROAD = r.road;
  CENTRE_LINE_Y = r.road.from + 3;
  NEAR_LANE_Y = r.road.from + 1.5;
  FAR_LANE_Y = r.road.from + 4.5;
  FAR_PAVEMENT = r.farPavement;
  HEDGE_Y = r.hedgeY;
  CROSSING = r.crossing;
  NO_STOPPING = { from: r.crossing.from - 3, to: r.crossing.to + 4 };
  KEEP_CLEAR = { from: r.doorX - 4.5, to: r.doorX + 4.5 };
  SIGN = { x: r.doorX + 5, y: r.building.y1 + 2 };
}

function adopt(l: StreetLayout): void {
  layout = l;
  adoptRoad(l.road);
  SHELTER = l.bus.shelter;
  SHELTER_PAD = l.bus.shelterPad;
  BUS_STOP_X = l.bus.busStopX;
  BUS_STOP_KERB = l.bus.kerb;
  BUS_STOP_WAIT = l.bus.wait;
  BUS_BAY = l.bus.bay;
  STREET_PROPS = l.kerbside.props;
  TACTILE = l.kerbside.tactile;
  BEACONS = l.kerbside.beacons;
  BIKE_RACKS = l.kerbside.racks;
  LAMPS = l.lamps;
  TREES = l.trees;
}

/** The street as it stands now (for checks over the whole layout). */
export const currentStreet = (): StreetLayout => layout;

adopt(streetFor(FLOORS[0]!, { paths: SITE_PATHS, trees: SITE_TREES }));
onPlanApplied((plan) => adopt(streetFor(plan, { paths: SITE_PATHS, trees: SITE_TREES })));

/* ------------------------------------------------------------------ ground */

export type GroundKind = 'grass' | 'paving' | 'sidewalk' | 'kerb' | 'kerb-far' | 'road' | 'crossing';

/** Whether the far hedge is open at tile x (the footpath from the crossing into the park). */
export function hedgeGap(x: number): boolean {
  return x >= DOOR_X && x <= DOOR_X + 1;
}

function onApron(x: number, y: number): boolean {
  const ring = x >= BUILDING.x0 - 1 && x <= BUILDING.x1 + 1 && y >= BUILDING.y0 - 1 && y <= BUILDING.y1 + 1;
  const forecourt = y > BUILDING.y1 && y < PAVEMENT.from && x >= FORECOURT.from && x <= FORECOURT.to;
  const shelterPad = y >= Math.floor(SHELTER.y) && y < PAVEMENT.from && x >= SHELTER_PAD.from && x < SHELTER_PAD.to;
  return ring || forecourt || shelterPad || (y >= HEDGE_Y && hedgeGap(x)) || onSitePath(x, y);
}

const onSitePath = (x: number, y: number): boolean => layout.gardenPaths.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);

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

/** Painter's order on the street: by foot y (the front edge of the footprint), then x. */
export function streetDepth(x: number, y: number, w: number, h: number): number {
  return (y + h) * 1000 + (x + w);
}

/** Whether something at tile (x, y) stands in front of the building on screen (drawn after it). */
export function inFrontOfBuilding(x: number, y: number): boolean {
  return y > BUILDING.y1 || x > BUILDING.x1;
}
