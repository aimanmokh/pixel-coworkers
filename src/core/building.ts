import { COLS, ROWS, WALL_ROWS, wallSegments, type Desk, type Rect, type Slot, type SlotStation, type WallTile } from './office';
import type { FloorPlan } from './floorplan';
import { MAIN } from './floors/main';
import type { Grid, Tile } from './path';

/**
 * The office as one walkable grid: the main floor's footprint, minus its
 * interior walls (doorways stay open) and furniture. Everything the
 * simulation needs (stations, desks, chairs, the street door) comes from here.
 */

export const FLOORS: readonly FloorPlan[] = [MAIN];
export const FLOOR_COUNT = FLOORS.length;

/** The storey a tile is on (there is one). */
export function levelOf(_t: Tile): number {
  return 0;
}

export const FLOOR_WALLS: readonly (readonly WallTile[])[] = FLOORS.map((f) => wallSegments(f.wallRuns, f.doorways));

function tilesOf(rects: readonly Rect[]): Set<number> {
  const set = new Set<number>();
  for (const r of rects) for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) set.add((r.y + j) * COLS + r.x + i);
  return set;
}

const OUTLINE = tilesOf(MAIN.outline);
const BLOCKED = new Set<number>([...tilesOf(MAIN.furniture.map((f) => f.rect)), ...FLOOR_WALLS[0]!.filter((w) => !w.door).map((w) => w.y * COLS + w.x)]);

/** Is this tile inside the office's footprint? */
export function insideOn(_level: number, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS && OUTLINE.has(y * COLS + x);
}

/** Is this tile a wall, furniture or outside the office? */
export function blockedOn(_level: number, x: number, y: number): boolean {
  if (x <= 0 || x >= COLS - 1 || y < WALL_ROWS || y >= ROWS - 1) return true;
  return !OUTLINE.has(y * COLS + x) || BLOCKED.has(y * COLS + x);
}

export const GRID: Grid = { w: COLS, h: ROWS, blocked: (x, y) => blockedOn(0, x, y) };

/** Every station's slots. */
export const SLOTS: Readonly<Record<SlotStation, readonly Slot[]>> = MAIN.slots as Record<SlotStation, readonly Slot[]>;

export const DESKS: readonly Desk[] = MAIN.desks;

/** Chairs for hired subagents, best first. */
export const HIRE_SEATS: readonly Slot[] = MAIN.seats;
export const STANDING: readonly Slot[] = MAIN.standing;

/** Where people arrive from and leave to: just inside the street door. */
export const DOOR: Tile = MAIN.entrance ?? { x: 20, y: ROWS - 2 };

const bossChair = MAIN.furniture.find((f) => f.kind === 'bossChair');
/** Where the boss sits. */
export const BOSS_SEAT: Tile = bossChair ? { x: bossChair.rect.x, y: bossChair.rect.y } : { x: 1, y: 2 };

/** The back-wall stretch over the planning spot: whiteboard, then the build light and the file wall. */
const boardXs = (SLOTS.board ?? []).map((s) => s.x);
const boardFrom = Math.min(...boardXs) - 1;
const boardTo = Math.max(...boardXs) + 2;
export const WHITEBOARD: Rect = { x: boardFrom, y: 0, w: boardTo - boardFrom, h: 2 };
export const BUILD_LIGHT: Rect = { x: boardTo, y: 0, w: 1, h: 2 };
export const FILE_WALL: Rect = { x: boardTo + 1, y: 0, w: 3, h: 2 };

/** A floor-local tile is the building tile (one storey). */
export function up<T extends Tile>(t: T, _level: number): T {
  return t;
}
