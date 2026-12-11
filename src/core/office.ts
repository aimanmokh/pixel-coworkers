import type { StationId } from './director';
import type { Grid, Tile } from './path';

/**
 * F1 of Bullpen Tower, in 16px tiles. Pure data so it can be tested headless.
 * Rows 0-1 are the back wall, row 16 the cut-away front wall. Column 39 is the
 * right wall with the lift doors; the glass lift shaft stands outside it.
 * See docs/BUILDING.md.
 */

export const TILE = 16;
export const COLS = 44;
export const ROWS = 17;
export const WALL_ROWS = 2;
/** The right wall of the floor; beyond it is the lift shaft and the outside. */
export const RIGHT_WALL = 39;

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
  | 'dogbed';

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

/** Desk pods: four desks per row, three rows; seats sit below the desk, facing the monitor. */
export const DESKS: readonly Desk[] = [4, 7, 11].flatMap((row) =>
  [9, 13, 17, 21].map((col) => ({ rect: r(col, row, 3, 1), seat: slot(col + 1, row + 1, 'up') })),
);

export const LIFT_SHAFT: Rect = r(40, 3, 3, 4);
export const LIFT_CAB: Rect = r(40, 4, 2, 2);
export const LIFT_DOORS: readonly Tile[] = [
  { x: RIGHT_WALL, y: 4 },
  { x: RIGHT_WALL, y: 5 },
];

export const FURNITURE: readonly Furniture[] = [
  { kind: 'shelf', rect: r(2, 2, 4, 1) },
  { kind: 'plant', rect: r(6, 2, 1, 1) },
  { kind: 'cabinet', rect: r(1, 5, 1, 4) },
  { kind: 'plant', rect: r(1, 9, 1, 1) },
  { kind: 'terminal', rect: r(1, 11, 1, 2) },
  { kind: 'rack', rect: r(1, 13, 1, 2) },
  ...DESKS.map((d, i) => ({ kind: 'desk' as const, rect: d.rect, desk: i })),
  { kind: 'plant', rect: r(24, 2, 1, 1) },
  { kind: 'glass', rect: r(25, 2, 1, 4) },
  { kind: 'table', rect: r(27, 4, 3, 2) },
  { kind: 'table', rect: r(30, 4, 3, 2) },
  { kind: 'glass', rect: r(34, 2, 1, 4) },
  { kind: 'coatrack', rect: r(36, 2, 1, 1) },
  { kind: 'plant', rect: r(38, 2, 1, 1) },
  { kind: 'bench', rect: r(26, 11, 6, 1) },
  { kind: 'glass', rect: r(32, 10, 1, 4) },
  { kind: 'bossChair', rect: r(35, 11, 1, 1) },
  { kind: 'bossDesk', rect: r(34, 12, 3, 1) },
  { kind: 'plant', rect: r(38, 10, 1, 1) },
  { kind: 'plant', rect: r(38, 15, 1, 1) },
  { kind: 'sofa', rect: r(33, 15, 3, 1) },
  { kind: 'dogbed', rect: r(37, 14, 1, 1) },
  { kind: 'fridge', rect: r(10, 15, 1, 1) },
  { kind: 'cooler', rect: r(15, 15, 1, 1) },
  { kind: 'archive', rect: r(3, 15, 3, 1) },
  { kind: 'mail', rect: r(8, 15, 2, 1) },
  { kind: 'coffee', rect: r(11, 15, 4, 1) },
  { kind: 'kiosk', rect: r(16, 15, 3, 1) },
  { kind: 'printer', rect: r(20, 15, 2, 1) },
  { kind: 'easel', rect: r(23, 15, 3, 1) },
];

export type SlotStation = Exclude<StationId, 'desk' | 'here' | 'peer'> | 'coffee' | 'coatrack';

const row = (xs: readonly number[], y: number, face: Dir): Slot[] => xs.map((x) => slot(x, y, face));

export const SLOTS: Readonly<Record<SlotStation, readonly Slot[]>> = {
  cabinet: [...row([2], 6, 'left'), ...row([2], 7, 'left'), ...row([2], 5, 'left'), ...row([2], 8, 'left'), ...row([3], 6, 'left'), ...row([3], 7, 'left')],
  terminal: [slot(2, 11, 'left'), slot(2, 12, 'left'), slot(3, 11, 'left'), slot(3, 12, 'left')],
  shelf: [...row([3, 4, 2, 5], 3, 'up'), ...row([3, 4, 2, 5], 4, 'up')],
  board: row([13, 11, 15, 12, 14], 2, 'up'),
  boss: row([35, 34, 36], 13, 'up'),
  mail: row([8, 9], 14, 'down'),
  archive: row([4, 3, 5], 14, 'down'),
  coffee: row([12, 13, 11, 14], 14, 'down'),
  coatrack: [slot(36, 3, 'up'), slot(37, 3, 'up')],
  kiosk: row([17, 16, 18], 14, 'down'),
  print: row([20, 21], 14, 'down'),
  studio: row([24, 23, 25], 14, 'down'),
};

/** Where hired subagents sit: round the meeting table first, then the project bench, then standing in the aisles. */
export const MEETING_SEATS: readonly Slot[] = [
  ...row([27, 28, 29, 30, 31, 32], 3, 'down'),
  ...row([27, 28, 29, 30, 31, 32], 6, 'up'),
  slot(26, 4, 'right'),
  slot(26, 5, 'right'),
  slot(33, 4, 'left'),
  slot(33, 5, 'left'),
];

export const BENCH_SEATS: readonly Slot[] = [...row([26, 27, 28, 29, 30, 31], 10, 'down'), ...row([26, 27, 28, 29, 30, 31], 12, 'up')];

export const AISLE_SPOTS: readonly Slot[] = [
  ...row([4, 6, 8, 10, 12, 14, 16, 18, 20, 22], 9, 'down'),
  ...row([9, 11, 13, 15, 17, 19, 21, 23], 13, 'up'),
];

/** Where people step out of the lift: inside the cab. */
export const DOOR: Tile = { x: 41, y: 4 };
export const BOSS_SEAT: Tile = { x: 35, y: 11 };
export const WHITEBOARD: Rect = r(10, 0, 7, 2);
/** Build light on the wall between the whiteboard and the file wall. */
export const BUILD_LIGHT: Rect = r(17, 0, 1, 2);
/** Cork board of files touched. */
export const FILE_WALL: Rect = r(18, 0, 3, 2);
export const WINDOWS: readonly Rect[] = [r(6, 0, 3, 2), r(21, 0, 3, 2), r(27, 0, 3, 2), r(35, 0, 3, 2)];

const inRect = (x: number, y: number, rc: Rect): boolean => x >= rc.x && x < rc.x + rc.w && y >= rc.y && y < rc.y + rc.h;

const footprint = new Set<number>(
  FURNITURE.flatMap(({ rect }) =>
    Array.from({ length: rect.w * rect.h }, (_, i) => (rect.y + Math.floor(i / rect.w)) * COLS + rect.x + (i % rect.w)),
  ),
);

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
