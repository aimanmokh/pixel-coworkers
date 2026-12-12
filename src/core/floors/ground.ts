import type { FloorPlan, WallRun } from '../floorplan';
import type { Dir, Furniture, FurnitureKind, Rect, Room, Slot } from '../office';
import type { Tile } from '../path';

/**
 * Ground floor of Bullpen Tower: the street-level public floor. The revolving
 * door sits at the back of a recessed entrance plaza cut into the front of the
 * building; it opens into a big irregular lobby that steps back in terraces
 * towards the right. Security gates in a glass screen lead to the lift lobby.
 * Along the back: mail room, print & ship (with a pickup counter nook) and a
 * security / IT corner. On the left: coat check and a café wing that pokes out
 * past the plaza, finished with a bay window.
 */

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const slot = (x: number, y: number, face: Dir): Slot => ({ x, y, face });
const f = (kind: FurnitureKind, x: number, y: number, w = 1, h = 1): Furniture => ({ kind, rect: r(x, y, w, h) });
const span = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const row = (xs: readonly number[], y: number, face: Dir): Slot[] => xs.map((x) => slot(x, y, face));
const run = (x: number, y: number, len: number, axis: 'x' | 'y', kind: WallRun['kind']): WallRun => ({ x, y, len, axis, kind });

/**
 * Footprint: a full-width back block, then the front breaks up. Left to right
 * along the street: the café wing (deepest, with a one-tile bay), the recessed
 * entrance plaza, the lobby's front bay, then two setbacks stepping up to the
 * right-hand side.
 */
const OUTLINE: readonly Rect[] = [
  r(1, 2, 32, 13), // back block, y 2..14
  r(1, 15, 11, 8), // café wing, y 15..22
  r(1, 23, 9, 2), // café wing, stepped in at the front-right corner
  r(3, 25, 5, 1), // café bay window
  r(12, 15, 5, 6), // entrance plaza notch, y 15..20
  r(17, 15, 10, 9), // lobby front bay, y 15..23
  r(27, 15, 3, 6), // first setback, y 15..20
  r(30, 15, 3, 3), // second setback, y 15..17
];

/** First match wins when a tile is painted, so the catch-all Lobby goes last. */
const ROOMS: readonly Room[] = [
  { name: 'Mail room', rect: r(1, 2, 6, 6), floor: 'iso-floor-vinyl', colour: '#d5d8d7' },
  { name: 'Print & Ship', rect: r(8, 2, 7, 6), more: [r(11, 8, 4, 2)], floor: 'iso-floor-vinyl', colour: '#d5d8d7' },
  { name: 'Security & IT', rect: r(16, 2, 7, 6), floor: 'iso-floor-vinyl', colour: '#d5d8d7' },
  { name: 'Lift lobby', rect: r(24, 2, 9, 7), floor: 'iso-floor-carpet-warm', colour: '#a1978c' },
  { name: 'Coat check', rect: r(1, 12, 5, 4), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Café', rect: r(1, 17, 11, 6), more: [r(1, 23, 9, 2), r(3, 25, 5, 1)], floor: 'iso-floor-oak', colour: '#c6a475' },
  {
    name: 'Lobby',
    rect: r(7, 11, 26, 4),
    more: [r(1, 9, 9, 2), r(16, 9, 17, 2), r(7, 15, 26, 2), r(12, 17, 15, 4), r(17, 21, 10, 3), r(27, 17, 3, 4), r(30, 17, 3, 1)],
    floor: 'iso-floor-terrazzo',
    colour: '#ece5d7',
  },
];

const WALL_RUNS: readonly WallRun[] = [
  run(7, 2, 6, 'y', 'wall'), // mail | print
  run(15, 2, 9, 'y', 'wall'), // print | IT, down past the counter nook
  run(23, 2, 8, 'y', 'glass'), // IT | lift lobby
  run(1, 8, 10, 'x', 'wall'), // mail + print front
  run(10, 8, 3, 'y', 'wall'), // counter nook, left side
  run(10, 10, 5, 'x', 'wall'), // counter nook front
  run(16, 8, 7, 'x', 'wall'), // IT front
  run(24, 9, 9, 'x', 'glass'), // security screen
  run(1, 11, 5, 'x', 'wall'),
  run(6, 11, 6, 'y', 'wall'),
  run(1, 16, 5, 'x', 'wall'),
];

const DOORWAYS: readonly Tile[] = [
  { x: 3, y: 8 }, { x: 4, y: 8 },
  { x: 12, y: 10 }, { x: 13, y: 10 },
  { x: 19, y: 8 }, { x: 20, y: 8 },
  { x: 25, y: 9 }, { x: 26, y: 9 },
  { x: 6, y: 13 }, { x: 6, y: 14 },
];

const CAFE_TABLES: readonly Rect[] = [r(2, 20, 3, 1), r(6, 20, 3, 1), r(2, 23, 3, 1), r(6, 23, 3, 1)];

const FURNITURE: readonly Furniture[] = [
  f('plant', 1, 2), f('mail', 2, 2, 2, 1), f('mail', 4, 2, 2, 1), f('plant', 6, 2), f('cabinet', 1, 6),
  f('printer', 8, 2, 2, 1), f('plant', 10, 2), f('printer', 11, 2, 2, 1), f('plant', 14, 2), f('table', 10, 5, 3, 2),
  f('table', 12, 8, 2, 1),
  f('kiosk', 17, 2, 3, 1), f('rack', 21, 2, 1, 2), f('rack', 22, 2, 1, 2), f('terminal', 16, 5, 1, 2), f('plant', 22, 6),
  f('plant', 24, 2), f('bench', 27, 2), f('bench', 28, 2), f('bench', 29, 2), f('plant', 31, 2),
  f('reception', 28, 10, 3, 1), f('plant', 24, 10), f('plant', 32, 10),
  f('armchair', 25, 17), f('sofa', 27, 19, 3, 1), f('armchair', 31, 17), f('plant', 32, 15), f('plant', 24, 15),
  f('plant', 12, 20), f('plant', 16, 20), f('plant', 17, 23), f('plant', 26, 23), f('armchair', 21, 22), f('armchair', 23, 22),
  f('coatrack', 1, 12), f('coatrack', 1, 13), f('coatrack', 1, 14), f('coatrack', 1, 15), f('plant', 5, 12),
  f('vending', 1, 17), f('coffee', 2, 17, 4, 1), f('cooler', 6, 17), f('plant', 11, 17),
  f('plant', 3, 25), f('plant', 7, 25),
  ...CAFE_TABLES.map((t) => ({ kind: 'canteenTable' as const, rect: t })),
];

const SLOTS: FloorPlan['slots'] = {
  mail: row([3, 4, 2, 5], 3, 'up'),
  print: row([8, 9, 11, 12], 3, 'up'),
  kiosk: row([18, 17, 19], 3, 'up'),
  coatrack: [slot(2, 13, 'left'), slot(2, 14, 'left'), slot(2, 12, 'left'), slot(2, 15, 'left')],
  coffee: row([3, 4, 2, 5], 18, 'up'),
};

/** Café chairs: both sides of the front tables, then the far side of the back tables. */
const SEATS: readonly Slot[] = [
  ...row([...span(6, 8), ...span(2, 4)], 19, 'down'),
  ...row([...span(6, 8), ...span(2, 4)], 21, 'up'),
  ...row([...span(6, 8), ...span(2, 4)], 24, 'up'),
];

/** Open lobby floor in front of the reception desk, clear of the entrance lane. */
const STANDING: readonly Slot[] = [...row(span(17, 21), 13, 'up'), ...row(span(17, 21), 15, 'up')];

export const GROUND: FloorPlan = {
  level: 0,
  name: 'Ground',
  outline: OUTLINE,
  rooms: ROOMS,
  wallRuns: WALL_RUNS,
  doorways: DOORWAYS,
  furniture: FURNITURE,
  slots: SLOTS,
  desks: [],
  seats: SEATS,
  standing: STANDING,
  windows: [r(2, 0, 4, 2), r(9, 0, 4, 2), r(26, 0, 5, 2)],
  entrance: { x: 14, y: 20 },
};
