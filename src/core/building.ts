import type { Desk, Rect, Slot, SlotStation, WallTile } from './office';
import type { FloorPlan } from './floorplan';
import { useSlots } from './affordances';
import { MAIN } from './floors/main';
import { findPath, type Grid, type Tile } from './path';
import { planGrid, reachableFrom, type PlanGrid } from './plan-grid';
import { roomSigns, type RoomSign } from './room-signs';
import { podDoor } from './pieces';
import { planningWall, type PlanningWall } from './planning-wall';
import { boundsOf, frameFor, type WorldFrame } from './layout-doc/orient';
import { docPlan, worldOf } from './layout-doc/world';
import type { LayoutDoc, WindowDoc } from './layout-doc/types';
import { withRoomTypes } from './room-types';
import { rectTiles } from './plan-derive';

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
export let DOOR: Tile = { x: 20, y: 46 };
/** Where the boss sits. */
export let BOSS_SEAT: Tile = { x: 1, y: 2 };
/** The tall-wall stretch over the planning spot: whiteboard, then the build light and the file wall (planning-wall). */
export let PLANNING: PlanningWall | null = null;

/** Where each room's name sign goes: the open floor tile nearest the middle of the room (never on furniture). */
export type { RoomSign };
export let ROOM_SIGNS: readonly RoomSign[] = [];

let current: PlanGrid = planGrid(MAIN);
/**
 * The world frame round the current footprint (frameFor): one wall column left, two wall rows
 * behind, one column right and four forecourt rows in front. 30 x 48 for the shipped office; read
 * it instead of COLS / ROWS so a larger, smaller or turned building gets its own frame.
 */
export let FRAME: WorldFrame = frameFor(boundsOf(MAIN.outline));
/** The layout document the office was built from (applyDoc), or null for a plan given directly. */
export let ACTIVE_DOC: LayoutDoc | null = null;
/** Every outer window of the active document in the world frame (all four sides); empty for a plain plan. */
export let WORLD_WINDOWS: readonly WindowDoc[] = [];
/** Bumped on every applyPlan, so caches (the drawn floor) know to redraw. */
export let PLAN_VERSION = 0;

/** Is this tile inside the office's footprint? */
export function insideFloor(x: number, y: number): boolean {
  return current.inside(x, y);
}

/** Seats (desk and hire chairs) cost this much extra to cross, so people walk round chairs when there is room. */
const SEAT_STEP = 3;
let seatTiles: ReadonlySet<string> = new Set();
export const GRID: Grid = {
  get w() {
    return current.grid.w;
  },
  get h() {
    return current.grid.h;
  },
  blocked: (x, y) => current.grid.blocked(x, y),
  stepCost: (x, y) => (seatTiles.has(`${x},${y}`) ? SEAT_STEP : 0),
};

function roomOf(plan: FloorPlan, t: Tile): string {
  return plan.rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => t.x >= q.x && t.x < q.x + q.w && t.y >= q.y && t.y < q.y + q.h))?.name ?? '';
}

/**
 * Seats fill the far end of a room first, so newcomers never squeeze past the seated. A room with a
 * screen fills from the screen end instead (its rows are reached from aisles, so nobody squeezes),
 * alternating sides, so a small meeting sits round the screen rather than at the far end.
 */
function farFirstByRoom(plan: FloorPlan, seats: readonly Slot[]): Slot[] {
  const walk = (s: Slot): number => findPath(GRID, DOOR, s)?.length ?? 0;
  const groups: Slot[][] = [];
  for (const s of seats) {
    const last = groups.at(-1);
    if (last && roomOf(plan, last[0]!) === roomOf(plan, s)) last.push(s);
    else groups.push([s]);
  }
  return groups.flatMap((g) => {
    const screen = screenIn(plan, roomOf(plan, g[0]!));
    if (!screen) return [...g].sort((a, b) => walk(b) - walk(a));
    const near = (s: Slot): number => Math.abs(s.x + 0.5 - screen.x) + Math.abs(s.y + 0.5 - screen.y);
    return [...g].sort((a, b) => near(a) - near(b));
  });
}

/** The centre of the TV in a room, if it has one. */
function screenIn(plan: FloorPlan, room: string): Tile | null {
  const tv = plan.furniture.find((f) => f.kind === 'tvStand' && roomOf(plan, f.rect) === room);
  return tv ? { x: tv.rect.x + tv.rect.w / 2, y: tv.rect.y + tv.rect.h / 2 } : null;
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

/** Thin posts (the check-in kiosks): anyone on the tiles round one but its user's reads as standing in it. */
const POSTS: ReadonlySet<string> = new Set(['kiosk']);
let clearTiles: ReadonlySet<string> = new Set();

/** The tiles round a rectangle (not its corners). */
function ringOf(r: Rect): [number, number][] {
  const across = Array.from({ length: r.w }, (_, i): [number, number][] => [[r.x + i, r.y - 1], [r.x + i, r.y + r.h]]);
  const down = Array.from({ length: r.h }, (_, j): [number, number][] => [[r.x - 1, r.y + j], [r.x + r.w, r.y + j]]);
  return [...across, ...down].flat();
}

/** Tiles to walk through but never to wait or idle on: round a post (but where its user stands) and a pod's door. */
function keepClearTiles(plan: FloorPlan, slots: Readonly<Record<string, readonly Slot[]>>): Set<string> {
  const used = new Set(Object.values(slots).flat().map((s) => `${s.x},${s.y}`));
  const out = new Set<string>();
  for (const f of plan.furniture) {
    if (f.kind === 'pod') out.add(`${podDoor(f.rect).x},${podDoor(f.rect).y}`);
    if (POSTS.has(f.kind)) for (const [x, y] of ringOf(f.rect)) if (!used.has(`${x},${y}`)) out.add(`${x},${y}`);
  }
  return out;
}

/** Nobody waits or idles here (doorways, the street door, round a post, a pod's door); walking through is fine. */
export function noWaiting(x: number, y: number): boolean {
  return isDoorway(x, y) || clearTiles.has(`${x},${y}`);
}

type PlanListener = (plan: FloorPlan) => void;
const listeners: PlanListener[] = [];

/**
 * Run `fn` after every applyPlan (the street, the garden, the picture's frame re-derive themselves).
 * Listeners run in the order they registered, which is import order, so a module's dependencies
 * have always re-derived before it does. Returns a function that unregisters it.
 */
export function onPlanApplied(fn: PlanListener): () => void {
  listeners.push(fn);
  return () => {
    const i = listeners.indexOf(fn);
    if (i >= 0) listeners.splice(i, 1);
  };
}

/** The middle of the footprint's front edge: where people arrive when a plan names no entrance. */
function frontDoor(plan: FloorPlan): Tile {
  const tiles = plan.outline.flatMap(rectTiles);
  const front = Math.max(...tiles.map((t) => t.y));
  const row = tiles.filter((t) => t.y === front).map((t) => t.x).sort((a, b) => a - b);
  return { x: row[Math.floor(row.length / 2)] ?? 1, y: front };
}

/** The boss's chair, or failing one the first footprint tile in reading order. */
function bossSeatOf(plan: FloorPlan): Tile {
  const chair = plan.furniture.find((f) => f.kind === 'bossChair');
  if (chair) return { x: chair.rect.x, y: chair.rect.y };
  const first = plan.outline.flatMap(rectTiles).sort((a, b) => a.y - b.y || a.x - b.x)[0];
  return first ?? { x: 1, y: 2 };
}

/**
 * Build the office from a layout document (docs/EDITOR.md): its world plan, with every room
 * carrying its type, and its windows on every side. Everything below re-derives as for applyPlan.
 */
export function applyDoc(doc: LayoutDoc): void {
  const world = worldOf(doc);
  const plan = withRoomTypes(docPlan(doc), doc.rooms.map((r) => r.type));
  applyPlanFrom(plan, doc, world.windows);
}

/** Swap in a (rearranged) office and recompute everything derived from it. */
export function applyPlan(plan: FloorPlan): void {
  applyPlanFrom(plan, null, []);
}

function applyPlanFrom(plan: FloorPlan, doc: LayoutDoc | null, windows: readonly WindowDoc[]): void {
  ACTIVE_DOC = doc;
  WORLD_WINDOWS = windows;
  derive(plan);
  for (const fn of [...listeners]) fn(plan);
}

function derive(plan: FloorPlan): void {
  current = planGrid(plan);
  FRAME = frameFor(boundsOf(plan.outline));
  FLOORS = [plan];
  FLOOR_WALLS = [current.walls];
  DOOR = plan.entrance ?? frontDoor(plan);
  DESKS = plan.desks;
  seatTiles = new Set([...plan.seats, ...plan.desks.map((d) => d.seat)].map((s) => `${s.x},${s.y}`));
  HIRE_SEATS = farFirstByRoom(plan, plan.seats);
  const reachable = reachableFrom(GRID, DOOR);
  SLOTS = { ...useSlots(plan.furniture, standable(plan, reachable)), ...plan.slots } as Record<SlotStation, readonly Slot[]>;
  clearTiles = keepClearTiles(plan, SLOTS);
  STANDING = plan.standing.filter((s) => reachable.has(`${s.x},${s.y}`));
  BOSS_SEAT = bossSeatOf(plan);
  PLANNING = planningWall(plan.furniture.find((f) => f.kind === 'whiteboard')?.rect ?? null);
  ROOM_SIGNS = roomSigns(plan, GRID.blocked);
  PLAN_VERSION += 1;
}

applyPlan(MAIN);
