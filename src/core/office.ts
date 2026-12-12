import type { StationId } from './director';
import type { FloorPlan, WallRun } from './floorplan';
import type { Grid, Tile } from './path';

/**
 * F1 of Bullpen Tower, in 16px tiles. Pure data so it can be tested headless.
 * Rows 0-1 are the back wall, the last row the cut-away front wall. Column
 * RIGHT_WALL is the right wall with the lift doors; the glass lift shaft
 * stands outside it. Rooms are separated by one-tile interior walls with
 * doorways. See docs/BUILDING.md.
 */

export const TILE = 16;
export const COLS = 38;
export const ROWS = 27;
export const WALL_ROWS = 2;
/** The right wall of the floor; beyond it is the lift shaft and the outside. */
export const RIGHT_WALL = 33;

export type Dir = 'up' | 'down' | 'left' | 'right';

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface Slot extends Tile {
  readonly face: Dir;
}

export type FurnitureKind =
  | 'shelf'
  | 'cabinet'
  | 'terminal'
  | 'rack'
  | 'desk'
  | 'bossDesk'
  | 'bossChair'
  | 'glass'
  | 'archive'
  | 'mail'
  | 'coffee'
  | 'table'
  | 'bench'
  | 'coatrack'
  | 'kiosk'
  | 'printer'
  | 'easel'
  | 'plant'
  | 'sofa'
  | 'fridge'
  | 'cooler'
  | 'dogbed'
  | 'armchair'
  | 'reception'
  | 'pingpong'
  | 'arcade'
  | 'beanbag'
  | 'vending'
  | 'canteenTable';

export interface Furniture {
  readonly kind: FurnitureKind;
  readonly rect: Rect;
  readonly desk?: number;
}

export interface Desk {
  readonly rect: Rect;
  readonly seat: Slot;
}

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const slot = (x: number, y: number, face: Dir): Slot => ({ x, y, face });

export interface Room {
  readonly name: string;
  readonly rect: Rect;
  /** More areas of the same room, for L-shaped or irregular rooms. */
  readonly more?: readonly Rect[];
  /** Open air (a roof terrace): decking floor, railings instead of outer walls. */
  readonly outdoor?: boolean;
  /** Floor finish: a sprite name in the iso sheet and a flat colour fallback. */
  readonly floor: string;
  readonly colour: string;
}

/**
 * F1's footprint is not a box: the front-left corner is cut away beside the
 * server room, the huddle room stops short of the front so the server room
 * juts out, the library ends in a notch on the right edge, and the canteen
 * wing steps back out past it onto an open-air balcony.
 */
const F1_OUTLINE: readonly Rect[] = [
  r(1, 2, 32, 11),
  r(1, 13, 30, 4),
  r(1, 17, 32, 4),
  r(4, 21, 29, 3),
  r(4, 24, 4, 2),
  r(16, 24, 17, 2),
];

export const ROOMS: readonly Room[] = [
  // L-shaped: the desk floor plus a breakout nook under the boss's corner bay.
  { name: 'Engineering', rect: r(1, 2, 19, 11), more: [r(20, 8, 6, 5)], floor: 'iso-floor-carpet-sage', colour: '#95a38e' },
  { name: 'Boss', rect: r(21, 2, 5, 5), floor: 'iso-floor-oak', colour: '#c6a475' },
  // L-shaped: the arrival hall, then a two-wide lane down to the corridor.
  { name: 'Lobby', rect: r(27, 2, 6, 6), more: [r(27, 8, 2, 5), r(27, 13, 4, 1)], floor: 'iso-floor-terrazzo', colour: '#ece5d7' },
  { name: 'Library', rect: r(30, 9, 3, 4), floor: 'iso-floor-carpet-forest', colour: '#4d6857' },
  { name: 'Corridor', rect: r(1, 14, 30, 2), floor: 'iso-floor-oak', colour: '#c6a475' },
  { name: 'Print room', rect: r(1, 17, 7, 4), floor: 'iso-floor-vinyl', colour: '#d5d8d7' },
  { name: 'Server room', rect: r(4, 22, 4, 4), floor: 'iso-floor-vinyl', colour: '#d5d8d7' },
  { name: 'Huddle', rect: r(9, 17, 6, 7), floor: 'iso-floor-carpet-warm', colour: '#a1978c' },
  { name: 'Boardroom', rect: r(16, 17, 9, 9), floor: 'iso-floor-carpet-warm', colour: '#a1978c' },
  { name: 'Canteen', rect: r(26, 17, 7, 5), floor: 'iso-floor-terrazzo', colour: '#ece5d7' },
  { name: 'Balcony', rect: r(26, 23, 7, 3), outdoor: true, floor: 'iso-floor-oak', colour: '#b08a5a' },
];

export type WallKind = 'wall' | 'glass';
export interface WallTile extends Tile {
  readonly kind: WallKind;
  /** Which way the wall runs through this tile. */
  readonly axis: 'x' | 'y';
  /** A doorway in the wall: drawn as a door frame, walkable. */
  readonly door?: boolean;
}

const F1_DOORWAYS: readonly Tile[] = [
  [3, 13], [4, 13], [16, 13], [17, 13], [20, 6], [23, 7], [24, 13], [25, 13], [29, 10], [29, 11],
  [6, 16], [7, 16], [5, 21], [9, 16], [10, 16], [23, 16], [24, 16], [26, 16], [27, 16], [29, 22],
].map(([x, y]) => ({ x: x!, y: y! }));

const run = (x: number, y: number, len: number, axis: 'x' | 'y', kind: WallKind): WallRun => ({ x, y, len, axis, kind });

const F1_WALL_RUNS: readonly WallRun[] = [
  run(1, 13, 25, 'x', 'wall'),
  run(20, 2, 6, 'y', 'glass'),
  run(21, 7, 5, 'x', 'glass'),
  run(26, 2, 12, 'y', 'glass'),
  run(29, 8, 5, 'y', 'wall'),
  run(30, 8, 3, 'x', 'wall'),
  run(1, 16, 30, 'x', 'wall'),
  run(9, 16, 6, 'x', 'glass'),
  run(16, 16, 9, 'x', 'glass'),
  run(8, 17, 7, 'y', 'wall'),
  run(15, 17, 7, 'y', 'glass'),
  run(25, 17, 9, 'y', 'glass'),
  run(4, 21, 4, 'x', 'wall'),
  run(26, 22, 7, 'x', 'glass'),
];

/** Every interior wall tile of a floor, doorways included and marked. Later runs win where they cross. */
export function wallSegments(runs: readonly WallRun[], doorways: readonly Tile[]): WallTile[] {
  const doors = new Set(doorways.map((d) => `${d.x},${d.y}`));
  const byTile = new Map<string, WallTile>();
  for (const w of runs) {
    for (let i = 0; i < w.len; i++) {
      const t = w.axis === 'x' ? { x: w.x + i, y: w.y } : { x: w.x, y: w.y + i };
      byTile.set(`${t.x},${t.y}`, { ...t, kind: w.kind, axis: w.axis, ...(doors.has(`${t.x},${t.y}`) ? { door: true } : {}) });
    }
  }
  return [...byTile.values()];
}

/** Every interior wall tile of F1, doorways included. */
export const WALL_SEGMENTS: readonly WallTile[] = wallSegments(F1_WALL_RUNS, F1_DOORWAYS);

/** The interior wall tiles people cannot walk through. */
export const WALLS: readonly WallTile[] = WALL_SEGMENTS.filter((w) => !w.door);

/** Engineering: twelve desks in low cubicles; seats sit below the desk, facing the monitor. */
export const DESKS: readonly Desk[] = [5, 8, 11].flatMap((row) =>
  [5, 9, 13, 17].map((col) => ({ rect: r(col, row, 3, 1), seat: slot(col + 1, row + 1, 'up') })),
);

export const LIFT_SHAFT: Rect = r(RIGHT_WALL + 1, 3, 3, 4);
export const LIFT_CAB: Rect = r(RIGHT_WALL + 1, 4, 2, 2);
export const LIFT_DOORS: readonly Tile[] = [
  { x: RIGHT_WALL, y: 4 },
  { x: RIGHT_WALL, y: 5 },
];

const f = (kind: FurnitureKind, x: number, y: number, w = 1, h = 1): Furniture => ({ kind, rect: r(x, y, w, h) });

export const FURNITURE: readonly Furniture[] = [
  f('plant', 1, 2), f('shelf', 2, 2, 4, 1), f('mail', 6, 2, 2, 1), f('plant', 8, 2),
  f('cabinet', 1, 5, 1, 4), f('plant', 1, 9), f('terminal', 1, 10, 1, 2), f('plant', 1, 12),
  ...DESKS.map((d, i) => ({ kind: 'desk' as const, rect: d.rect, desk: i })),
  // Boss's corner bay
  f('plant', 21, 2), f('bossChair', 23, 3), f('bossDesk', 22, 4, 3, 1), f('dogbed', 25, 5), f('plant', 25, 2),
  // Engineering's breakout nook
  f('cooler', 20, 8), f('arcade', 24, 8), f('arcade', 25, 8), f('pingpong', 21, 9, 3, 2),
  f('beanbag', 21, 12), f('beanbag', 22, 12), f('plant', 25, 12),
  // Lobby
  f('plant', 27, 2), f('reception', 28, 3, 3, 1), f('coatrack', 31, 2), f('coatrack', 32, 2),
  f('armchair', 29, 7), f('sofa', 30, 7, 3, 1),
  // Library
  f('archive', 30, 9, 3, 1), f('armchair', 31, 11), f('armchair', 32, 11), f('plant', 32, 12),
  // Print and server rooms
  f('printer', 1, 17, 2, 1), f('kiosk', 3, 17, 3, 1), f('plant', 1, 20),
  f('rack', 4, 22, 1, 2), f('rack', 6, 22, 1, 2), f('rack', 7, 22, 1, 2),
  f('easel', 12, 17, 3, 1), f('table', 10, 21, 3, 2),
  f('table', 17, 19, 3, 2), f('table', 20, 19, 3, 2), f('plant', 16, 25), f('plant', 24, 25),
  // Canteen, then the balcony tables outside
  f('vending', 26, 17), f('coffee', 28, 17, 4, 1), f('fridge', 32, 17),
  f('canteenTable', 26, 19, 3, 1), f('canteenTable', 30, 19, 3, 1), f('canteenTable', 26, 24, 3, 1), f('canteenTable', 30, 24, 3, 1),
];

export type SlotStation = Exclude<StationId, 'desk' | 'here' | 'peer'> | 'coffee' | 'coatrack';

const row = (xs: readonly number[], y: number, face: Dir): Slot[] => xs.map((x) => slot(x, y, face));
const span = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Stations on F1: the everyday work stays on this floor. */
export const SLOTS: Readonly<Partial<Record<SlotStation, readonly Slot[]>>> = {
  cabinet: [...row([2], 5, 'left'), ...row([2], 6, 'left'), ...row([2], 7, 'left'), ...row([2], 8, 'left'), ...row([3], 6, 'left'), ...row([3], 7, 'left')],
  terminal: [slot(2, 10, 'left'), slot(2, 11, 'left'), slot(3, 10, 'left'), slot(3, 11, 'left')],
  shelf: [...row([3, 4, 2, 5], 3, 'up'), ...row([3, 4, 2, 5], 4, 'up')],
  board: row([12, 11, 13, 10, 14], 2, 'up'),
  boss: row([23, 22, 24], 5, 'up'),
};

/** Hired subagents sit round the boardroom table first... */
export const MEETING_SEATS: readonly Slot[] = [
  ...row(span(17, 22), 18, 'down'),
  ...row(span(17, 22), 21, 'up'),
  slot(16, 19, 'right'),
  slot(16, 20, 'right'),
  slot(23, 19, 'left'),
  slot(23, 20, 'left'),
];

/** ...then the huddle room... */
export const HUDDLE_SEATS: readonly Slot[] = [
  ...row([10, 11, 12], 20, 'down'),
  ...row([10, 11, 12], 23, 'up'),
  slot(9, 21, 'right'),
  slot(9, 22, 'right'),
  slot(13, 21, 'left'),
  slot(13, 22, 'left'),
];

/** ...then the canteen benches, indoors and out on the balcony. */
export const CANTEEN_SEATS: readonly Slot[] = [26, 30].flatMap((x0) =>
  span(x0, x0 + 2).flatMap((x) => [slot(x, 18, 'down'), slot(x, 20, 'up'), slot(x, 23, 'down'), slot(x, 25, 'up')]),
);

/** Every overflow chair after the boardroom. */
export const BENCH_SEATS: readonly Slot[] = [...HUDDLE_SEATS, ...CANTEEN_SEATS];

/** Standing room when every chair is taken: the back of the boardroom, then the corridor's far lane. */
export const AISLE_SPOTS: readonly Slot[] = [...row(span(17, 23), 23, 'up'), ...row([3, 5, 7, 9, 11, 13, 15, 19, 21], 15, 'up')];

/** Where people step out of the lift: inside the cab. */
export const DOOR: Tile = { x: RIGHT_WALL + 2, y: 4 };
export const BOSS_SEAT: Tile = { x: 23, y: 3 };
export const WHITEBOARD: Rect = r(9, 0, 7, 2);
/** Build light on the wall beside the whiteboard. */
export const BUILD_LIGHT: Rect = r(16, 0, 1, 2);
/** Cork board of files touched. */
export const FILE_WALL: Rect = r(17, 0, 3, 2);
export const WINDOWS: readonly Rect[] = [r(2, 0, 4, 2), r(21, 0, 4, 2), r(28, 0, 4, 2)];

/** F1 as one storey of the building. */
export const F1: FloorPlan = {
  level: 1,
  name: 'F1',
  rooms: ROOMS,
  wallRuns: F1_WALL_RUNS,
  doorways: F1_DOORWAYS,
  furniture: FURNITURE,
  outline: F1_OUTLINE,
  slots: SLOTS,
  desks: DESKS,
  seats: [...MEETING_SEATS, ...BENCH_SEATS],
  standing: AISLE_SPOTS,
  windows: WINDOWS,
};

const inRect = (x: number, y: number, rc: Rect): boolean => x >= rc.x && x < rc.x + rc.w && y >= rc.y && y < rc.y + rc.h;

const insideOutline = (x: number, y: number): boolean => F1_OUTLINE.some((rc) => inRect(x, y, rc));

const footprint = new Set<number>([
  ...FURNITURE.flatMap(({ rect }) =>
    Array.from({ length: rect.w * rect.h }, (_, i) => (rect.y + Math.floor(i / rect.w)) * COLS + rect.x + (i % rect.w)),
  ),
  ...WALLS.map((w) => w.y * COLS + w.x),
]);

export const GRID: Grid = {
  w: COLS,
  h: ROWS,
  blocked: (x, y) => {
    if (x <= 0 || x >= COLS - 1 || y < WALL_ROWS || y >= ROWS - 1) return true;
    if (x === RIGHT_WALL) return !LIFT_DOORS.some((d) => d.y === y);
    if (x > RIGHT_WALL) return !inRect(x, y, LIFT_CAB);
    return !insideOutline(x, y) || footprint.has(y * COLS + x);
  },
};
