import type { StationId } from './director';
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
  /** Floor finish: a sprite name in the iso sheet and a flat colour fallback. */
  readonly floor: string;
  readonly colour: string;
}

export const ROOMS: readonly Room[] = [
  { name: 'Engineering', rect: r(1, 2, 19, 11), floor: 'iso-floor-carpet', colour: '#58697f' },
  { name: 'Boss', rect: r(21, 2, 5, 6), floor: 'iso-floor-carpet-b', colour: '#7a4f63' },
  { name: 'Library', rect: r(21, 9, 5, 4), floor: 'iso-floor-wood', colour: '#a87850' },
  { name: 'Lobby', rect: r(27, 2, 6, 12), floor: 'iso-floor-tile', colour: '#c9c4b8' },
  { name: 'Corridor', rect: r(1, 14, 32, 2), floor: 'iso-floor-wood', colour: '#c4956a' },
  { name: 'Print room', rect: r(1, 17, 7, 4), floor: 'iso-floor-tile', colour: '#b9b3a8' },
  { name: 'Server room', rect: r(1, 22, 7, 4), floor: 'iso-floor-tile', colour: '#5d6377' },
  { name: 'Huddle', rect: r(9, 17, 6, 9), floor: 'iso-floor-carpet', colour: '#4e6e68' },
  { name: 'Boardroom', rect: r(16, 17, 9, 9), floor: 'iso-floor-carpet-b', colour: '#4e6e68' },
  { name: 'Canteen', rect: r(26, 17, 7, 9), floor: 'iso-floor-tile', colour: '#d8d2c4' },
];

export type WallKind = 'wall' | 'glass';
export interface WallTile extends Tile {
  readonly kind: WallKind;
  /** Which way the wall runs through this tile. */
  readonly axis: 'x' | 'y';
}

const DOORWAYS = new Set(
  [
    [3, 13], [4, 13], [16, 13], [17, 13], [20, 6], [20, 7], [20, 9], [20, 10], [24, 13], [25, 13],
    [6, 16], [7, 16], [4, 21], [9, 16], [10, 16], [23, 16], [24, 16], [26, 16], [27, 16],
  ].map(([x, y]) => `${x},${y}`),
);

function wallRun(x: number, y: number, len: number, axis: 'x' | 'y', kind: WallKind): WallTile[] {
  return Array.from({ length: len }, (_, i) => (axis === 'x' ? { x: x + i, y, kind, axis } : { x, y: y + i, kind, axis }));
}

/** Interior walls (doorways removed). Later runs win where they cross earlier ones. */
export const WALLS: readonly WallTile[] = (() => {
  const runs = [
    wallRun(1, 13, 25, 'x', 'wall'),
    wallRun(20, 8, 5, 'y', 'wall'),
    wallRun(20, 2, 6, 'y', 'glass'),
    wallRun(26, 2, 12, 'y', 'glass'),
    wallRun(21, 8, 5, 'x', 'glass'),
    wallRun(1, 16, 32, 'x', 'wall'),
    wallRun(9, 16, 6, 'x', 'glass'),
    wallRun(16, 16, 9, 'x', 'glass'),
    wallRun(8, 17, 9, 'y', 'wall'),
    wallRun(15, 17, 9, 'y', 'glass'),
    wallRun(25, 17, 9, 'y', 'glass'),
    wallRun(1, 21, 7, 'x', 'wall'),
  ].flat();
  const byTile = new Map(runs.map((w) => [`${w.x},${w.y}`, w] as const));
  return [...byTile.values()].filter((w) => !DOORWAYS.has(`${w.x},${w.y}`));
})();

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
  f('plant', 21, 2), f('bossChair', 23, 3), f('bossDesk', 22, 4, 3, 1), f('dogbed', 25, 6), f('plant', 25, 2),
  f('archive', 22, 9, 3, 1), f('plant', 25, 9), f('armchair', 21, 12), f('armchair', 22, 12),
  f('plant', 27, 2), f('reception', 28, 3, 3, 1), f('coatrack', 31, 2), f('coatrack', 32, 2),
  f('sofa', 27, 6, 3, 1), f('armchair', 30, 6),
  f('pingpong', 28, 9, 3, 2), f('arcade', 27, 12), f('beanbag', 28, 12), f('beanbag', 29, 12), f('cooler', 30, 12),
  f('printer', 1, 17, 2, 1), f('kiosk', 3, 17, 3, 1), f('plant', 1, 20),
  f('rack', 2, 22, 1, 2), f('rack', 3, 22, 1, 2), f('rack', 5, 22, 1, 2), f('rack', 6, 22, 1, 2),
  f('easel', 12, 17, 3, 1), f('table', 10, 21, 3, 2),
  f('table', 17, 19, 3, 2), f('table', 20, 19, 3, 2), f('plant', 16, 25), f('plant', 24, 25),
  f('vending', 26, 17), f('coffee', 28, 17, 4, 1), f('fridge', 32, 17),
  f('canteenTable', 26, 20, 3, 1), f('canteenTable', 30, 20, 3, 1), f('canteenTable', 26, 23, 3, 1), f('canteenTable', 30, 23, 3, 1),
  f('plant', 32, 25),
];

export type SlotStation = Exclude<StationId, 'desk' | 'here' | 'peer'> | 'coffee' | 'coatrack';

const row = (xs: readonly number[], y: number, face: Dir): Slot[] => xs.map((x) => slot(x, y, face));
const span = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export const SLOTS: Readonly<Record<SlotStation, readonly Slot[]>> = {
  cabinet: [...row([2], 5, 'left'), ...row([2], 6, 'left'), ...row([2], 7, 'left'), ...row([2], 8, 'left'), ...row([3], 6, 'left'), ...row([3], 7, 'left')],
  terminal: [slot(2, 10, 'left'), slot(2, 11, 'left'), slot(3, 10, 'left'), slot(3, 11, 'left')],
  shelf: [...row([3, 4, 2, 5], 3, 'up'), ...row([3, 4, 2, 5], 4, 'up')],
  board: row([12, 11, 13, 10, 14], 2, 'up'),
  boss: row([23, 22, 24], 5, 'up'),
  archive: row([23, 22, 24], 10, 'up'),
  coatrack: [slot(31, 3, 'up'), slot(32, 3, 'up')],
  kiosk: row([4, 3, 5], 18, 'up'),
  print: row([1, 2], 18, 'up'),
  mail: row([6, 7], 3, 'up'),
  studio: row([13, 12, 14], 18, 'up'),
  coffee: row([29, 30, 28, 31], 18, 'up'),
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

/** ...then the canteen benches. */
export const CANTEEN_SEATS: readonly Slot[] = [26, 30].flatMap((x0) =>
  span(x0, x0 + 2).flatMap((x) => [slot(x, 19, 'down'), slot(x, 21, 'up'), slot(x, 22, 'down'), slot(x, 24, 'up')]),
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

const inRect = (x: number, y: number, rc: Rect): boolean => x >= rc.x && x < rc.x + rc.w && y >= rc.y && y < rc.y + rc.h;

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
    return footprint.has(y * COLS + x);
  },
};
