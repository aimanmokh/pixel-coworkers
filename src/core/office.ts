import type { StationId } from './director';
import type { Grid, Tile } from './path';

/** The office floor plan, in 16px tiles. Pure data so it can be tested headless. */

export const TILE = 16;
/** The main office is 30 tiles wide; the project room annex extends it to the right. */
export const MAIN_COLS = 30;
export const COLS = 44;
export const ROWS = 17;
export const WALL_ROWS = 2;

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
  | 'plant';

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

export const DESKS: readonly Desk[] = [6, 11].flatMap((row) =>
  [7, 12, 17].map((col) => ({ rect: r(col, row, 3, 1), seat: slot(col + 1, row + 1, 'up') })),
);

export const FURNITURE: readonly Furniture[] = [
  { kind: 'shelf', rect: r(2, 2, 4, 1) },
  { kind: 'cabinet', rect: r(1, 5, 1, 4) },
  { kind: 'plant', rect: r(1, 9, 1, 1) },
  { kind: 'terminal', rect: r(1, 11, 1, 2) },
  { kind: 'rack', rect: r(1, 13, 1, 2) },
  { kind: 'plant', rect: r(7, 2, 1, 1) },
  { kind: 'plant', rect: r(20, 2, 1, 1) },
  { kind: 'glass', rect: r(22, 2, 1, 4) },
  { kind: 'bossChair', rect: r(25, 3, 1, 1) },
  { kind: 'bossDesk', rect: r(24, 4, 3, 1) },
  { kind: 'plant', rect: r(28, 13, 1, 1) },
  { kind: 'table', rect: r(24, 10, 3, 2) },
  { kind: 'archive', rect: r(5, 15, 3, 1) },
  { kind: 'coatrack', rect: r(12, 15, 1, 1) },
  { kind: 'mail', rect: r(20, 15, 2, 1) },
  { kind: 'coffee', rect: r(25, 15, 4, 1) },
  ...DESKS.map((d, i) => ({ kind: 'desk' as const, rect: d.rect, desk: i })),
  ...[4, 8, 12].map((y) => ({ kind: 'bench' as const, rect: r(31, y, 11, 1) })),
  { kind: 'kiosk', rect: r(31, 15, 3, 1) },
  { kind: 'printer', rect: r(35, 15, 2, 1) },
  { kind: 'easel', rect: r(39, 15, 3, 1) },
];

export type SlotStation = Exclude<StationId, 'desk' | 'here' | 'peer'> | 'coffee' | 'coatrack';

export const SLOTS: Readonly<Record<SlotStation, readonly Slot[]>> = {
  cabinet: [
    slot(2, 6, 'left'),
    slot(2, 7, 'left'),
    slot(2, 5, 'left'),
    slot(2, 8, 'left'),
    slot(3, 6, 'left'),
    slot(3, 7, 'left'),
    slot(3, 5, 'left'),
    slot(3, 8, 'left'),
  ],
  terminal: [slot(2, 11, 'left'), slot(2, 12, 'left'), slot(3, 11, 'left'), slot(3, 12, 'left')],
  shelf: [
    slot(3, 3, 'up'),
    slot(4, 3, 'up'),
    slot(2, 3, 'up'),
    slot(5, 3, 'up'),
    slot(3, 4, 'up'),
    slot(4, 4, 'up'),
    slot(2, 4, 'up'),
    slot(5, 4, 'up'),
  ],
  board: [slot(11, 2, 'up'), slot(9, 2, 'up'), slot(13, 2, 'up')],
  boss: [slot(25, 5, 'up'), slot(24, 5, 'up'), slot(26, 5, 'up')],
  mail: [slot(20, 14, 'down'), slot(21, 14, 'down')],
  archive: [slot(6, 14, 'down'), slot(5, 14, 'down'), slot(7, 14, 'down')],
  coffee: [slot(27, 14, 'down'), slot(26, 14, 'down')],
  coatrack: [slot(12, 14, 'down'), slot(10, 14, 'down')],
  kiosk: [slot(32, 14, 'down'), slot(31, 14, 'down'), slot(33, 14, 'down')],
  print: [slot(35, 14, 'down'), slot(36, 14, 'down')],
  studio: [slot(40, 14, 'down'), slot(39, 14, 'down'), slot(41, 14, 'down')],
};

/** Where hired subagents sit: round the meeting table first, then standing in the aisles. */
export const MEETING_SEATS: readonly Slot[] = [
  slot(24, 9, 'down'),
  slot(25, 9, 'down'),
  slot(26, 9, 'down'),
  slot(24, 12, 'up'),
  slot(25, 12, 'up'),
  slot(26, 12, 'up'),
  slot(23, 10, 'right'),
  slot(23, 11, 'right'),
  slot(27, 10, 'left'),
  slot(27, 11, 'left'),
];

export const AISLE_SPOTS: readonly Slot[] = [
  ...[8, 10, 12, 14, 16, 18, 20].map((x) => slot(x, 9, 'down')),
  ...[9, 11, 13, 15, 17, 19].map((x) => slot(x, 4, 'down')),
  ...[9, 11, 13, 15, 17, 19].map((x) => slot(x, 14, 'up')),
];

/** Project room: three long benches with chairs on both sides. */
export const ANNEX: Rect = r(30, 2, 13, 14);
export const ANNEX_DOOR_ROWS: readonly number[] = [8, 9];
export const ANNEX_SEATS: readonly Slot[] = [4, 8, 12].flatMap((ty) =>
  [31, 33, 35, 37, 39, 41].flatMap((x) => [slot(x, ty - 1, 'down'), slot(x, ty + 1, 'up')]),
);

export const DOOR: Tile = { x: 14, y: 15 };
export const BOSS_SEAT: Tile = { x: 25, y: 3 };
export const WHITEBOARD: Rect = r(8, 0, 7, 2);
/** Build light on the wall between the whiteboard and the windows. */
export const BUILD_LIGHT: Rect = r(15, 0, 1, 2);
/** Cork board of files touched, between the windows and the boss's office. */
export const FILE_WALL: Rect = r(19, 0, 3, 2);
export const WINDOWS: readonly Rect[] = [r(16, 0, 3, 2), r(23, 0, 2, 2), r(26, 0, 2, 2)];

const footprint = new Set<number>(
  FURNITURE.flatMap(({ rect }) =>
    Array.from({ length: rect.w * rect.h }, (_, i) => (rect.y + Math.floor(i / rect.w)) * COLS + rect.x + (i % rect.w)),
  ),
);

export const GRID: Grid = {
  w: COLS,
  h: ROWS,
  blocked: (x, y) =>
    x <= 0 ||
    x >= COLS - 1 ||
    y < WALL_ROWS ||
    y >= ROWS - 1 ||
    (x === MAIN_COLS - 1 && !ANNEX_DOOR_ROWS.includes(y)) ||
    footprint.has(y * COLS + x),
};
