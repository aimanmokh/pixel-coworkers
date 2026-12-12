import type { FloorPlan, WallRun } from '../floorplan';
import type { Dir, Furniture, FurnitureKind, Rect, Room, Slot } from '../office';
import type { Tile } from '../path';

/**
 * F2 of Bullpen Tower: the setback top floor, the collaboration and creative
 * floor. Indoors: a long glass brainstorm hall for big subagent crowds, a
 * design studio with a stepped wall, the records archive, an L-shaped lounge /
 * game room and a pantry nook by the lift. Outdoors: an open-air roof terrace
 * wrapping the front of the building, with tables and a bar.
 *
 * Footprint (camera sees the front-left edge y=max and front-right edge x=max):
 * full width back to the corridor, then the east end steps back at y 14, the
 * west corner steps back at y 21 and the terrace's east edge steps back at x 23.
 */

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const slot = (x: number, y: number, face: Dir): Slot => ({ x, y, face });
const f = (kind: FurnitureKind, x: number, y: number, w = 1, h = 1): Furniture => ({ kind, rect: r(x, y, w, h) });
const span = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const row = (xs: readonly number[], y: number, face: Dir): Slot[] => xs.map((x) => slot(x, y, face));
const run = (x: number, y: number, len: number, axis: 'x' | 'y', kind: WallRun['kind']): WallRun => ({ x, y, len, axis, kind });

const LIFT_LANDING: Tile = { x: 32, y: 4 };
const distToLift = (t: Tile): number => Math.abs(t.x - LIFT_LANDING.x) + Math.abs(t.y - LIFT_LANDING.y);
const byLift = (slots: readonly Slot[]): Slot[] => [...slots].sort((a, b) => distToLift(a) - distToLift(b));

/** The storey's footprint: a stepped, setback block rather than a box. */
const OUTLINE: readonly Rect[] = [
  r(1, 2, 32, 12), // back block: studio, hall, landing, pantry, corridor
  r(1, 14, 26, 7), // middle: archive, lounge, terrace wing (east end set back)
  r(5, 21, 18, 5), // front: the terrace's long deck (west corner set back)
];

const ROOMS: readonly Room[] = [
  { name: 'Studio', rect: r(1, 2, 8, 5), more: [r(1, 7, 6, 4)], floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Brainstorm hall', rect: r(10, 2, 17, 9), more: [r(8, 8, 2, 3)], floor: 'iso-floor-carpet-warm', colour: '#a1978c' },
  { name: 'Landing', rect: r(28, 2, 5, 6), floor: 'iso-floor-terrazzo', colour: '#ece5d7' },
  { name: 'Pantry', rect: r(28, 8, 5, 6), floor: 'iso-floor-terrazzo', colour: '#ece5d7' },
  { name: 'Corridor', rect: r(1, 12, 27, 2), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Archive', rect: r(1, 15, 8, 6), floor: 'iso-floor-carpet-forest', colour: '#4d6857' },
  { name: 'Lounge', rect: r(10, 15, 12, 4), more: [r(10, 19, 6, 2)], floor: 'iso-floor-carpet-sage', colour: '#95a38e' },
  {
    name: 'Roof terrace',
    rect: r(5, 22, 18, 4),
    more: [r(23, 15, 4, 6), r(17, 20, 6, 2)],
    outdoor: true,
    floor: 'iso-floor-wood',
    colour: '#b08a5e',
  },
];

const WALL_RUNS: readonly WallRun[] = [
  // Studio's stepped east wall
  run(9, 2, 5, 'y', 'wall'),
  run(7, 7, 3, 'x', 'wall'),
  run(7, 8, 3, 'y', 'wall'),
  run(1, 11, 7, 'x', 'wall'),
  // The long glass hall
  run(8, 11, 20, 'x', 'glass'),
  run(27, 2, 10, 'y', 'glass'),
  // Pantry screen off the landing
  run(30, 7, 3, 'x', 'glass'),
  // Corridor's south side; glass doors onto the terrace wing
  run(1, 14, 22, 'x', 'wall'),
  run(23, 14, 4, 'x', 'glass'),
  // Archive
  run(9, 15, 6, 'y', 'wall'),
  // Lounge, glazed onto the terrace
  run(22, 15, 4, 'y', 'glass'),
  run(16, 19, 7, 'x', 'glass'),
  run(16, 20, 1, 'y', 'glass'),
  // The indoor block's front wall behind the terrace deck
  run(5, 21, 12, 'x', 'wall'),
];

const DOORWAYS: readonly Tile[] = ([
  [4, 11], [5, 11], [17, 11], [18, 11], [27, 8], [27, 9],
  [7, 14], [8, 14], [12, 14], [13, 14], [24, 14], [25, 14], [16, 20],
] as const).map(([x, y]) => ({ x, y }));

/** Five meeting tables side by side make one 15x2 conference table. */
const HALL_TABLE_XS = [11, 14, 17, 20, 23];
const HALL_TABLE_Y = 5;

const LOUNGE_TABLES: readonly Rect[] = [r(13, 17, 3, 1), r(18, 17, 3, 1)];
const TERRACE_TABLES: readonly Rect[] = [r(23, 17, 3, 1), r(7, 23, 3, 1), r(12, 23, 3, 1)];

const FURNITURE: readonly Furniture[] = [
  // Studio
  f('plant', 1, 2), f('easel', 2, 2, 3, 1), f('easel', 5, 2, 3, 1), f('plant', 8, 2),
  f('cabinet', 1, 7), f('cabinet', 1, 8), f('table', 3, 8, 3, 2), f('plant', 6, 7),
  // Brainstorm hall
  f('plant', 10, 2), f('plant', 26, 2),
  ...HALL_TABLE_XS.map((x) => f('table', x, HALL_TABLE_Y, 3, 2)),
  f('plant', 8, 10), f('plant', 26, 10),
  // Landing and pantry
  f('plant', 28, 2), f('sofa', 29, 2, 3, 1),
  f('vending', 30, 8), f('fridge', 31, 8), f('cooler', 32, 8), f('canteenTable', 30, 11, 3, 1),
  // Archive
  f('archive', 1, 15, 3, 1), f('archive', 4, 15, 3, 1),
  f('cabinet', 1, 18), f('cabinet', 1, 19), f('table', 4, 18, 3, 2), f('plant', 8, 20),
  // Lounge / game room
  f('arcade', 10, 15), f('arcade', 11, 15), f('plant', 21, 15),
  ...LOUNGE_TABLES.map(({ x, y, w, h }) => f('canteenTable', x, y, w, h)),
  f('beanbag', 21, 17), f('pingpong', 11, 19, 3, 2), f('plant', 10, 20),
  // Roof terrace: a bar by the glass doors, tables, loungers and planters
  f('cooler', 26, 15), f('plant', 23, 15), f('plant', 26, 20),
  ...TERRACE_TABLES.map(({ x, y, w, h }) => f('canteenTable', x, y, w, h)),
  f('beanbag', 18, 24), f('beanbag', 20, 24), f('sofa', 17, 22, 3, 1),
  f('plant', 5, 22), f('plant', 5, 25), f('plant', 22, 25), f('plant', 22, 22),
];

/** Chairs on both long sides of a table: the row behind faces down, the row in front faces up. */
const around = (t: Rect): Slot[] => [...row(span(t.x, t.x + t.w - 1), t.y - 1, 'down'), ...row(span(t.x, t.x + t.w - 1), t.y + t.h, 'up')];

const HALL_XS = span(11, 25);
const HALL_SEATS: readonly Slot[] = byLift([
  ...row(HALL_XS, HALL_TABLE_Y - 1, 'down'),
  ...row(HALL_XS, HALL_TABLE_Y + 2, 'up'),
  slot(10, 5, 'right'), slot(10, 6, 'right'),
  slot(26, 5, 'left'), slot(26, 6, 'left'),
]);

const LOUNGE_SEATS: readonly Slot[] = byLift(LOUNGE_TABLES.flatMap(around));
const TERRACE_SEATS: readonly Slot[] = byLift(TERRACE_TABLES.flatMap(around));

/** Standing room: behind the far chairs, then along the hall's back windows. */
const STANDING: readonly Slot[] = byLift([
  ...row(span(11, 25).filter((x) => x % 2 === 1), 9, 'up'),
  ...row(span(12, 24).filter((x) => x % 2 === 0), 3, 'down'),
]);

export const F2: FloorPlan = {
  level: 2,
  name: 'F2',
  outline: OUTLINE,
  rooms: ROOMS,
  wallRuns: WALL_RUNS,
  doorways: DOORWAYS,
  furniture: FURNITURE,
  slots: {
    studio: row([6, 3, 5, 2, 4, 7], 3, 'up'),
    archive: row([5, 2, 4, 1, 3, 6], 16, 'up'),
  },
  desks: [],
  seats: [...HALL_SEATS, ...LOUNGE_SEATS, ...TERRACE_SEATS],
  standing: STANDING,
  windows: [r(2, 0, 4, 2), r(12, 0, 4, 2), r(18, 0, 4, 2), r(23, 0, 3, 2), r(29, 0, 3, 2)],
};
