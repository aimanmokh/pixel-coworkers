import { COLS, ROWS, WALK_THROUGH, WALL_ROWS, wallSegments, type Desk, type Rect, type Slot, type SlotStation, type WallTile } from './office';
import type { FloorPlan } from './floorplan';
import { MAIN } from './floors/main';
import { findPath, type Grid, type Tile } from './path';

/**
 * The office as one walkable grid: the main floor's footprint, minus its
 * interior walls (doorways stay open) and furniture. Everything the
 * simulation needs (stations, desks, chairs, the street door) comes from here.
 */

export const FLOORS: readonly FloorPlan[] = [MAIN];

export const FLOOR_WALLS: readonly (readonly WallTile[])[] = FLOORS.map((f) => wallSegments(f.wallRuns, f.doorways));

function tilesOf(rects: readonly Rect[]): Set<number> {
  const set = new Set<number>();
  for (const r of rects) for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) set.add((r.y + j) * COLS + r.x + i);
  return set;
}

const OUTLINE = tilesOf(MAIN.outline);
const BLOCKED = new Set<number>([...tilesOf(MAIN.furniture.filter((f) => !WALK_THROUGH.has(f.kind)).map((f) => f.rect)), ...FLOOR_WALLS[0]!.filter((w) => !w.door).map((w) => w.y * COLS + w.x)]);

/** Is this tile inside the office's footprint? */
export function insideFloor(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS && OUTLINE.has(y * COLS + x);
}

/** Is this tile a wall, furniture or outside the office? */
function blocked(x: number, y: number): boolean {
  if (x <= 0 || x >= COLS - 1 || y < WALL_ROWS || y >= ROWS - 1) return true;
  return !OUTLINE.has(y * COLS + x) || BLOCKED.has(y * COLS + x);
}

export const GRID: Grid = { w: COLS, h: ROWS, blocked };

/** Every station's slots. */
export const SLOTS: Readonly<Record<SlotStation, readonly Slot[]>> = MAIN.slots as Record<SlotStation, readonly Slot[]>;

export const DESKS: readonly Desk[] = MAIN.desks;

/**
 * Chairs for hired subagents, best room first; inside each room the seats farthest from the door
 * fill first, so people who arrive early never block the way for those behind them.
 */
export const HIRE_SEATS: readonly Slot[] = farFirstByRoom(MAIN.seats);
export const STANDING: readonly Slot[] = MAIN.standing;

/** Where people arrive from and leave to: just inside the street door. */
export const DOOR: Tile = MAIN.entrance ?? { x: 20, y: ROWS - 2 };

function roomOf(t: Tile): string {
  return MAIN.rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => t.x >= q.x && t.x < q.x + q.w && t.y >= q.y && t.y < q.y + q.h))?.name ?? '';
}

function farFirstByRoom(seats: readonly Slot[]): Slot[] {
  const door = MAIN.entrance ?? { x: 20, y: ROWS - 2 };
  const walk = (s: Slot): number => findPath(GRID, door, s)?.length ?? 0;
  const groups: Slot[][] = [];
  for (const s of seats) {
    const last = groups.at(-1);
    if (last && roomOf(last[0]!) === roomOf(s)) last.push(s);
    else groups.push([s]);
  }
  return groups.flatMap((g) => [...g].sort((a, b) => walk(b) - walk(a)));
}

const bossChair = MAIN.furniture.find((f) => f.kind === 'bossChair');
/** Where the boss sits. */
export const BOSS_SEAT: Tile = bossChair ? { x: bossChair.rect.x, y: bossChair.rect.y } : { x: 1, y: 2 };

/** The back-wall stretch over the planning spot: whiteboard, then the build light and the file wall. */
const boardXs = (SLOTS.board ?? []).map((s) => s.x);
const boardFrom = Math.min(...boardXs) - 1;
const boardTo = Math.max(...boardXs) + 2;
export const WHITEBOARD: Rect = { x: boardFrom, y: 0, w: boardTo - boardFrom, h: 2 };
export const BUILD_LIGHT: Rect = { x: boardTo, y: 0, w: 2, h: 2 };
export const FILE_WALL: Rect = { x: boardTo + 2, y: 0, w: 3, h: 2 };

/** Where each room's name sign goes: the open floor tile nearest the middle of the room (never on furniture). */
export interface RoomSign {
  readonly name: string;
  readonly x: number;
  readonly y: number;
}

function signFor(room: FloorPlan['rooms'][number]): RoomSign | null {
  const rects = [room.rect, ...(room.more ?? [])];
  const tiles = rects.flatMap((r) => Array.from({ length: r.w * r.h }, (_, i) => ({ x: r.x + (i % r.w), y: r.y + Math.floor(i / r.w) })));
  const cx = tiles.reduce((n, t) => n + t.x, 0) / tiles.length;
  const cy = tiles.reduce((n, t) => n + t.y, 0) / tiles.length;
  const open = tiles.filter((t) => !blocked(t.x, t.y));
  if (open.length === 0) return null;
  const best = open.reduce((a, b) => (Math.hypot(a.x - cx, a.y - cy) <= Math.hypot(b.x - cx, b.y - cy) ? a : b));
  return { name: room.name, ...best };
}

export const ROOM_SIGNS: readonly RoomSign[] = MAIN.rooms
  .filter((r) => !/corridor/i.test(r.name))
  .map(signFor)
  .filter((s): s is RoomSign => s !== null);
