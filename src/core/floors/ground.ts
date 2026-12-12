import type { FloorPlan, WallRun } from '../floorplan';
import type { Dir, Furniture, FurnitureKind, Rect, Room, Slot } from '../office';
import type { Tile } from '../path';

/**
 * Ground floor of Bullpen Tower: the street-level public floor. The revolving
 * door in the front wall opens into a big open lobby; security gates in a glass
 * screen lead to the lift lobby. Along the back: mail room, print & ship and a
 * security / IT corner. On the left: coat check and a café open to the lobby.
 */

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const slot = (x: number, y: number, face: Dir): Slot => ({ x, y, face });
const f = (kind: FurnitureKind, x: number, y: number, w = 1, h = 1): Furniture => ({ kind, rect: r(x, y, w, h) });
const span = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const row = (xs: readonly number[], y: number, face: Dir): Slot[] => xs.map((x) => slot(x, y, face));
const run = (x: number, y: number, len: number, axis: 'x' | 'y', kind: WallRun['kind']): WallRun => ({ x, y, len, axis, kind });

/** First match wins when a tile is painted, so the catch-all Lobby goes last. */
const ROOMS: readonly Room[] = [
  { name: 'Mail room', rect: r(1, 2, 6, 6), floor: 'iso-floor-vinyl', colour: '#d5d8d7' },
  { name: 'Print & Ship', rect: r(8, 2, 7, 6), floor: 'iso-floor-vinyl', colour: '#d5d8d7' },
  { name: 'Security & IT', rect: r(16, 2, 7, 6), floor: 'iso-floor-vinyl', colour: '#d5d8d7' },
  { name: 'Lift lobby', rect: r(24, 2, 9, 7), floor: 'iso-floor-carpet-warm', colour: '#a1978c' },
  { name: 'Coat check', rect: r(1, 12, 5, 4), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Café', rect: r(1, 17, 11, 9), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Hall', rect: r(1, 9, 22, 2), floor: 'iso-floor-terrazzo', colour: '#ece5d7' },
  { name: 'Lobby', rect: r(7, 10, 26, 16), floor: 'iso-floor-terrazzo', colour: '#ece5d7' },
];

const WALL_RUNS: readonly WallRun[] = [
  run(7, 2, 6, 'y', 'wall'),
  run(15, 2, 6, 'y', 'wall'),
  run(23, 2, 8, 'y', 'glass'),
  run(1, 8, 22, 'x', 'wall'),
  run(24, 9, 9, 'x', 'glass'),
  run(1, 11, 5, 'x', 'wall'),
  run(6, 11, 6, 'y', 'wall'),
  run(1, 16, 5, 'x', 'wall'),
];

const DOORWAYS: readonly Tile[] = [
  { x: 3, y: 8 }, { x: 4, y: 8 },
  { x: 11, y: 8 }, { x: 12, y: 8 },
  { x: 19, y: 8 }, { x: 20, y: 8 },
  { x: 25, y: 9 }, { x: 26, y: 9 },
  { x: 6, y: 13 }, { x: 6, y: 14 },
];

const CAFE_TABLES: readonly Rect[] = [r(2, 20, 3, 1), r(6, 20, 3, 1), r(2, 23, 3, 1), r(6, 23, 3, 1)];

const FURNITURE: readonly Furniture[] = [
  f('plant', 1, 2), f('mail', 2, 2, 2, 1), f('mail', 4, 2, 2, 1), f('plant', 6, 2), f('cabinet', 1, 6),
  f('printer', 8, 2, 2, 1), f('plant', 10, 2), f('printer', 11, 2, 2, 1), f('plant', 14, 2), f('table', 10, 5, 3, 2),
  f('kiosk', 17, 2, 3, 1), f('rack', 21, 2, 1, 2), f('rack', 22, 2, 1, 2), f('terminal', 16, 5, 1, 2), f('plant', 22, 6),
  f('plant', 24, 2), f('bench', 27, 2), f('bench', 28, 2), f('bench', 29, 2), f('plant', 31, 2),
  f('reception', 28, 10, 3, 1), f('plant', 24, 10), f('plant', 32, 10),
  f('armchair', 25, 17), f('sofa', 27, 19, 3, 1), f('armchair', 31, 17), f('plant', 32, 15), f('plant', 24, 15),
  f('plant', 12, 25), f('plant', 17, 25),
  f('coatrack', 1, 12), f('coatrack', 1, 13), f('coatrack', 1, 14), f('coatrack', 1, 15), f('plant', 5, 12),
  f('vending', 1, 17), f('coffee', 2, 17, 4, 1), f('cooler', 6, 17), f('plant', 11, 17),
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
  rooms: ROOMS,
  wallRuns: WALL_RUNS,
  doorways: DOORWAYS,
  furniture: FURNITURE,
  slots: SLOTS,
  desks: [],
  seats: SEATS,
  standing: STANDING,
  windows: [r(2, 0, 4, 2), r(9, 0, 4, 2), r(26, 0, 5, 2)],
  entrance: { x: 14, y: 25 },
};
