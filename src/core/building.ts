import { ROWS, type Desk, type Rect, type Slot, type SlotStation, type WallTile } from './office';
import type { FloorPlan } from './floorplan';
import { useSlots } from './affordances';
import { MAIN } from './floors/main';
import { findPath, type Grid, type Tile } from './path';
import { planGrid, reachableFrom, type PlanGrid } from './plan-grid';

/**
 * The office as one walkable grid: the main floor's footprint, minus its interior walls (doorways
 * stay open) and furniture. Everything the simulation needs (stations, desks, chairs, the street
 * door) comes from here.
 *
 * These are live bindings: `applyPlan` swaps in a rearranged office (from the layout editor) and
 * recomputes every value below, so importers always read the current office. GRID keeps its
 * identity (its `blocked` reads the current plan), so copies of it stay correct too.
 */

export let FLOORS: readonly FloorPlan[] = [MAIN];
export let FLOOR_WALLS: readonly (readonly WallTile[])[] = [];
/** Every station's slots. */
export let SLOTS: Readonly<Record<SlotStation, readonly Slot[]>>;
export let DESKS: readonly Desk[] = [];
/**
 * Chairs for hired subagents, best room first; inside each room the seats farthest from the door
 * fill first, so people who arrive early never block the way for those behind them.
 */
export let HIRE_SEATS: readonly Slot[] = [];
export let STANDING: readonly Slot[] = [];
/** Where people arrive from and leave to: just inside the street door. */
export let DOOR: Tile = { x: 20, y: ROWS - 2 };
/** Where the boss sits. */
export let BOSS_SEAT: Tile = { x: 1, y: 2 };
/** The back-wall stretch over the planning spot: whiteboard, then the build light and the file wall. */
export let WHITEBOARD: Rect = { x: 0, y: 0, w: 0, h: 2 };
export let BUILD_LIGHT: Rect = { x: 0, y: 0, w: 2, h: 2 };
export let FILE_WALL: Rect = { x: 0, y: 0, w: 3, h: 2 };

/** Where each room's name sign goes: the open floor tile nearest the middle of the room (never on furniture). */
export interface RoomSign {
  readonly name: string;
  readonly x: number;
  readonly y: number;
}
export let ROOM_SIGNS: readonly RoomSign[] = [];

let current: PlanGrid = planGrid(MAIN);
/** Bumped on every applyPlan, so caches (the drawn floor) know to redraw. */
export let PLAN_VERSION = 0;

/** Is this tile inside the office's footprint? */
export function insideFloor(x: number, y: number): boolean {
  return current.inside(x, y);
}

export const GRID: Grid = { w: current.grid.w, h: current.grid.h, blocked: (x, y) => current.grid.blocked(x, y) };

function roomOf(plan: FloorPlan, t: Tile): string {
  return plan.rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => t.x >= q.x && t.x < q.x + q.w && t.y >= q.y && t.y < q.y + q.h))?.name ?? '';
}

function farFirstByRoom(plan: FloorPlan, seats: readonly Slot[]): Slot[] {
  const walk = (s: Slot): number => findPath(GRID, DOOR, s)?.length ?? 0;
  const groups: Slot[][] = [];
  for (const s of seats) {
    const last = groups.at(-1);
    if (last && roomOf(plan, last[0]!) === roomOf(plan, s)) last.push(s);
    else groups.push([s]);
  }
  return groups.flatMap((g) => [...g].sort((a, b) => walk(b) - walk(a)));
}

function signFor(room: FloorPlan['rooms'][number]): RoomSign | null {
  const rects = [room.rect, ...(room.more ?? [])];
  const tiles = rects.flatMap((r) => Array.from({ length: r.w * r.h }, (_, i) => ({ x: r.x + (i % r.w), y: r.y + Math.floor(i / r.w) })));
  const cx = tiles.reduce((n, t) => n + t.x, 0) / tiles.length;
  const cy = tiles.reduce((n, t) => n + t.y, 0) / tiles.length;
  const open = tiles.filter((t) => !GRID.blocked(t.x, t.y));
  if (open.length === 0) return null;
  const best = open.reduce((a, b) => (Math.hypot(a.x - cx, a.y - cy) <= Math.hypot(b.x - cx, b.y - cy) ? a : b));
  return { name: room.name, ...best };
}

function placeWallDecor(slots: readonly Slot[]): void {
  const xs = slots.map((s) => s.x);
  const from = xs.length > 0 ? Math.min(...xs) - 1 : 0;
  const to = xs.length > 0 ? Math.max(...xs) + 2 : 0;
  WHITEBOARD = { x: from, y: 0, w: to - from, h: 2 };
  BUILD_LIGHT = { x: to, y: 0, w: 2, h: 2 };
  FILE_WALL = { x: to + 2, y: 0, w: 3, h: 2 };
}

/**
 * Tiles a furniture use may put someone on: reachable open floor that is not a chair, a desk seat,
 * a tool station's slot, standing room or a doorway (nobody loiters in a door frame).
 */
function standable(plan: FloorPlan, reachable: ReadonlySet<string>): (t: Tile) => boolean {
  const k = (t: Tile): string => `${t.x},${t.y}`;
  const kept = new Set([
    ...plan.seats, ...plan.standing, ...plan.desks.map((d) => d.seat), ...Object.values(plan.slots).flat(), ...plan.doorways,
  ].map(k));
  return (t) => reachable.has(k(t)) && !kept.has(k(t));
}

/** A doorway or the street door: open floor nobody should stand around on. */
export function isDoorway(x: number, y: number): boolean {
  return (x === DOOR.x && y === DOOR.y) || FLOORS[0]!.doorways.some((d) => d.x === x && d.y === y);
}

/** Swap in a (rearranged) office and recompute everything derived from it. */
export function applyPlan(plan: FloorPlan): void {
  current = planGrid(plan);
  FLOORS = [plan];
  FLOOR_WALLS = [current.walls];
  DOOR = plan.entrance ?? { x: 20, y: ROWS - 2 };
  DESKS = plan.desks;
  HIRE_SEATS = farFirstByRoom(plan, plan.seats);
  const reachable = reachableFrom(GRID, DOOR);
  SLOTS = { ...useSlots(plan.furniture, standable(plan, reachable)), ...plan.slots } as Record<SlotStation, readonly Slot[]>;
  STANDING = plan.standing.filter((s) => reachable.has(`${s.x},${s.y}`));
  const chair = plan.furniture.find((f) => f.kind === 'bossChair');
  BOSS_SEAT = chair ? { x: chair.rect.x, y: chair.rect.y } : { x: 1, y: 2 };
  placeWallDecor(SLOTS.board ?? []);
  ROOM_SIGNS = plan.rooms
    .filter((r) => !/corridor/i.test(r.name))
    .map(signFor)
    .filter((s): s is RoomSign => s !== null);
  PLAN_VERSION += 1;
}

applyPlan(MAIN);
