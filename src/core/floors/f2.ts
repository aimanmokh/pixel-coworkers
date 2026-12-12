import type { FloorPlan, WallRun } from '../floorplan';
import type { Dir, Furniture, FurnitureKind, Rect, Room, Slot } from '../office';
import type { Tile } from '../path';

/**
 * F2 of Bullpen Tower: the collaboration and creative floor. A glass-walled
 * brainstorm hall for big subagent crowds, a design studio, the records
 * archive, a lounge / game room and a small pantry, all off one corridor.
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

const ROOMS: readonly Room[] = [
  { name: 'Studio', rect: r(1, 2, 8, 9), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Brainstorm hall', rect: r(10, 2, 17, 9), floor: 'iso-floor-carpet-warm', colour: '#a1978c' },
  { name: 'Landing', rect: r(28, 2, 5, 10), floor: 'iso-floor-terrazzo', colour: '#ece5d7' },
  { name: 'Corridor', rect: r(1, 12, 32, 2), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Archive', rect: r(1, 15, 8, 11), floor: 'iso-floor-carpet-forest', colour: '#4d6857' },
  { name: 'Lounge', rect: r(10, 15, 15, 11), floor: 'iso-floor-carpet-sage', colour: '#95a38e' },
  { name: 'Pantry', rect: r(26, 15, 7, 11), floor: 'iso-floor-terrazzo', colour: '#ece5d7' },
];

const WALL_RUNS: readonly WallRun[] = [
  run(9, 2, 9, 'y', 'wall'),
  run(27, 2, 9, 'y', 'glass'),
  run(1, 11, 9, 'x', 'wall'),
  run(10, 11, 18, 'x', 'glass'),
  run(1, 14, 32, 'x', 'wall'),
  run(9, 15, 11, 'y', 'wall'),
  run(25, 15, 11, 'y', 'wall'),
];

const DOORWAYS: readonly Tile[] = ([
  [4, 11], [5, 11], [17, 11], [18, 11], [27, 8], [27, 9],
  [7, 14], [8, 14], [16, 14], [17, 14], [28, 14], [29, 14],
] as const).map(([x, y]) => ({ x, y }));

/** Five meeting tables side by side make one 15x2 conference table. */
const HALL_TABLE_XS = [11, 14, 17, 20, 23];
const HALL_TABLE_Y = 5;

const FURNITURE: readonly Furniture[] = [
  // Studio
  f('plant', 1, 2), f('easel', 2, 2, 3, 1), f('easel', 5, 2, 3, 1), f('plant', 8, 2),
  f('cabinet', 1, 6), f('cabinet', 1, 7), f('table', 4, 7, 3, 2), f('plant', 1, 10),
  // Brainstorm hall
  f('plant', 10, 2), f('plant', 26, 2),
  ...HALL_TABLE_XS.map((x) => f('table', x, HALL_TABLE_Y, 3, 2)),
  f('plant', 10, 10), f('plant', 26, 10),
  // Landing
  f('plant', 28, 2), f('sofa', 29, 10, 3, 1),
  // Archive
  f('archive', 1, 15, 3, 1), f('archive', 4, 15, 3, 1),
  f('cabinet', 1, 19), f('cabinet', 1, 20), f('cabinet', 1, 21), f('table', 4, 21, 3, 2), f('plant', 1, 25), f('plant', 8, 25),
  // Lounge / game room
  f('arcade', 10, 15), f('arcade', 11, 15), f('arcade', 12, 15), f('plant', 24, 15),
  f('pingpong', 19, 17, 3, 2), f('sofa', 11, 19, 3, 1), f('beanbag', 11, 21), f('beanbag', 13, 21),
  f('canteenTable', 12, 23, 3, 1), f('canteenTable', 19, 22, 3, 1),
  f('beanbag', 23, 20), f('beanbag', 23, 21), f('plant', 10, 25), f('plant', 24, 25),
  // Pantry
  f('fridge', 26, 15), f('vending', 27, 15), f('cooler', 32, 15),
  f('canteenTable', 27, 20, 3, 1), f('canteenTable', 27, 23, 3, 1), f('plant', 32, 25),
];

const HALL_XS = span(11, 25);
const HALL_SEATS: readonly Slot[] = byLift([
  ...row(HALL_XS, HALL_TABLE_Y - 1, 'down'),
  ...row(HALL_XS, HALL_TABLE_Y + 2, 'up'),
  slot(10, 5, 'right'), slot(10, 6, 'right'),
  slot(26, 5, 'left'), slot(26, 6, 'left'),
]);

const LOUNGE_SEATS: readonly Slot[] = byLift([
  ...row(span(12, 14), 22, 'down'), ...row(span(12, 14), 24, 'up'),
  ...row(span(19, 21), 21, 'down'), ...row(span(19, 21), 23, 'up'),
]);

/** Standing room: behind the far chairs, then along the hall's back windows. */
const STANDING: readonly Slot[] = byLift([
  ...row(span(11, 25).filter((x) => x % 2 === 1), 9, 'up'),
  ...row(span(12, 24).filter((x) => x % 2 === 0), 3, 'down'),
]);

export const F2: FloorPlan = {
  level: 2,
  name: 'F2',
  rooms: ROOMS,
  wallRuns: WALL_RUNS,
  doorways: DOORWAYS,
  furniture: FURNITURE,
  slots: {
    studio: row([6, 3, 5, 2, 4, 7], 3, 'up'),
    archive: row([5, 2, 4, 1, 3, 6], 16, 'up'),
  },
  desks: [],
  seats: [...HALL_SEATS, ...LOUNGE_SEATS],
  standing: STANDING,
  windows: [r(2, 0, 4, 2), r(12, 0, 4, 2), r(18, 0, 4, 2), r(23, 0, 3, 2), r(29, 0, 3, 2)],
};
