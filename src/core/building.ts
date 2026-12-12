import { F1, LIFT_CAB, ROWS, COLS, WALL_ROWS, RIGHT_WALL, wallSegments, type Desk, type Slot, type SlotStation, type WallTile } from './office';
import type { FloorPlan } from './floorplan';
import { F2 } from './floors/f2';
import { GROUND } from './floors/ground';
import type { Grid, Tile } from './path';

/**
 * Bullpen Tower: the storeys stacked into one tile world. Storey `level`
 * occupies rows level*ROWS .. level*ROWS+ROWS-1 of the building grid, so a
 * tile's y says which floor it is on. The glass lift's cab links the same cab
 * tile on every floor, which is how people (and the path finder) change
 * floors.
 */

export const FLOORS: readonly FloorPlan[] = [GROUND, F1, F2];
export const FLOOR_COUNT = FLOORS.length;

export function levelOf(t: Tile): number {
  return Math.max(0, Math.min(FLOOR_COUNT - 1, Math.floor(t.y / ROWS)));
}

/** A floor-local tile on `level` to building coordinates. */
export function up<T extends Tile>(t: T, level: number): T {
  return { ...t, y: t.y + level * ROWS };
}

/** Building coordinates back to the floor-local tile. */
export function local<T extends Tile>(t: T): T {
  return { ...t, y: t.y - levelOf(t) * ROWS };
}

export const FLOOR_WALLS: readonly (readonly WallTile[])[] = FLOORS.map((f) => wallSegments(f.wallRuns, f.doorways));

const inCab = (x: number, y: number): boolean => x >= LIFT_CAB.x && x < LIFT_CAB.x + LIFT_CAB.w && y >= LIFT_CAB.y && y < LIFT_CAB.y + LIFT_CAB.h;

function blockedSet(plan: FloorPlan, walls: readonly WallTile[]): Set<number> {
  const set = new Set<number>();
  for (const { rect } of plan.furniture) {
    for (let j = 0; j < rect.h; j++) for (let i = 0; i < rect.w; i++) set.add((rect.y + j) * COLS + rect.x + i);
  }
  for (const w of walls) if (!w.door) set.add(w.y * COLS + w.x);
  return set;
}

const BLOCKED = FLOORS.map((f, i) => blockedSet(f, FLOOR_WALLS[i]!));

function outlineSet(plan: FloorPlan): Set<number> {
  const set = new Set<number>();
  for (const r of plan.outline) for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) set.add((r.y + j) * COLS + r.x + i);
  return set;
}

const OUTLINES = FLOORS.map(outlineSet);

/** Is this floor-local tile inside storey `level`'s footprint? */
export function insideOn(level: number, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS && OUTLINES[level]!.has(y * COLS + x);
}
const LIFT_DOOR_ROWS = new Set([LIFT_CAB.y, LIFT_CAB.y + 1]);

/** Is this floor-local tile on `level` a wall, furniture or outside the floor? */
export function blockedOn(level: number, x: number, y: number): boolean {
  if (x <= 0 || x >= COLS - 1 || y < WALL_ROWS || y >= ROWS - 1) return true;
  if (x === RIGHT_WALL) return !LIFT_DOOR_ROWS.has(y);
  if (x > RIGHT_WALL) return !inCab(x, y);
  return !insideOn(level, x, y) || BLOCKED[level]!.has(y * COLS + x);
}

/** Seconds of walking a lift ride is worth when choosing a route. */
const LIFT_COST = 14;

export const GRID: Grid = {
  w: COLS,
  h: ROWS * FLOOR_COUNT,
  blocked: (x, y) => blockedOn(levelOf({ x, y }), x, y - levelOf({ x, y }) * ROWS),
  links: (x, y) => {
    const level = levelOf({ x, y });
    const ly = y - level * ROWS;
    if (!inCab(x, ly)) return [];
    return FLOORS.map((_, l) => l).filter((l) => l !== level).map((l) => ({ x, y: ly + l * ROWS }));
  },
  linkCost: LIFT_COST,
};

function collectSlots(): Record<SlotStation, readonly Slot[]> {
  const out: Partial<Record<SlotStation, Slot[]>> = {};
  for (const f of FLOORS) {
    for (const [station, slots] of Object.entries(f.slots) as [SlotStation, readonly Slot[]][]) {
      out[station] = [...(out[station] ?? []), ...slots.map((s) => up(s, f.level))];
    }
  }
  return out as Record<SlotStation, readonly Slot[]>;
}

/** Every station's slots, in building coordinates. */
export const SLOTS: Readonly<Record<SlotStation, readonly Slot[]>> = collectSlots();

export const DESKS: readonly Desk[] = FLOORS.flatMap((f) => f.desks.map((d) => ({ rect: { ...d.rect, y: d.rect.y + f.level * ROWS }, seat: up(d.seat, f.level) })));

/** Chairs for hired subagents, best first: the brainstorm hall upstairs, then F1, then the ground floor. */
export const HIRE_SEATS: readonly Slot[] = [2, 1, 0].flatMap((l) => FLOORS[l]!.seats.map((s) => up(s, l)));
export const STANDING: readonly Slot[] = [2, 1, 0].flatMap((l) => FLOORS[l]!.standing.map((s) => up(s, l)));

/** Where people arrive from and leave to: the street entrance on the ground floor. */
export const DOOR: Tile = up(GROUND.entrance ?? { x: 14, y: ROWS - 2 }, 0);

export const BOSS_LEVEL = 1;
export { BOSS_SEAT as BOSS_SEAT_LOCAL } from './office';
