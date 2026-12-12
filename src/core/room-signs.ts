import type { FloorPlan } from './floorplan';
import type { Rect } from './office';

/**
 * Where each room's name is painted on the floor (UI-04). The words run along the room's x axis
 * over several tiles. They go on the run of open floor that fits them and sits nearest the room's
 * middle. An open tile has no furniture, chair or rug, and belongs to this room (first match: the
 * terrace is not the canteen). Rows whose front neighbours have furniture are avoided, because in
 * the iso view that furniture stands in front of the words. Rooms too small to label get no decal:
 * they carry a wall plate instead. Pure, so every room of the default floor can be tested.
 */

export interface RoomSign {
  readonly name: string;
  /** Tile-space centre of the words (fractional). */
  readonly x: number;
  readonly y: number;
  /** Screen pixels per font pixel. */
  readonly scale: 1 | 2;
  /** The tiles under the words, left to right. */
  readonly from: number;
  readonly to: number;
}

/** Rooms smaller than this (in tiles) get a wall plate, not a floor name. */
export const MIN_SIGN_TILES = 25;

/** Screen pixels a tile advances along x (HALF_W in iso-proj). */
const TILE_SPAN = 16;
/** The pixel font's advance and glyph width. */
const textPx = (text: string): number => (text.length === 0 ? 0 : text.length * 6 - 1);

const inRect = (r: Rect, x: number, y: number): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** Name of the room a tile belongs to (first match wins, as when the floor is painted). */
export function roomAt(plan: FloorPlan, x: number, y: number): string | null {
  return plan.rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => inRect(q, x, y)))?.name ?? null;
}

function coveredSet(plan: FloorPlan): Set<string> {
  const out = new Set<string>();
  const add = (r: Rect): void => {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) out.add(`${x},${y}`);
  };
  plan.furniture.forEach((f) => add(f.rect));
  plan.desks.forEach((d) => add({ x: d.seat.x, y: d.seat.y, w: 1, h: 1 }));
  plan.seats.forEach((s) => add({ x: s.x, y: s.y, w: 1, h: 1 }));
  return out;
}

/** Chairs: low, so they hide only the bottom edge of words just behind them. */
function chairSet(plan: FloorPlan): Set<string> {
  return new Set<string>([...plan.desks.map((d) => `${d.seat.x},${d.seat.y}`), ...plan.seats.map((s) => `${s.x},${s.y}`)]);
}

/** Furniture that stands up (a rug lies flat and hides nothing behind it). */
function standingSet(plan: FloorPlan): Set<string> {
  const out = new Set<string>();
  // The revolving front door stands in the facade like a piece of furniture.
  if (plan.entrance) for (const dx of [-1, 0, 1]) out.add(`${plan.entrance.x + dx},${plan.entrance.y}`);
  for (const f of plan.furniture) {
    if (f.kind === 'rug') continue;
    for (let y = f.rect.y; y < f.rect.y + f.rect.h; y++) for (let x = f.rect.x; x < f.rect.x + f.rect.w; x++) out.add(`${x},${y}`);
  }
  return out;
}

interface Run {
  readonly y: number;
  readonly from: number;
  readonly to: number;
}

function runsOf(tiles: readonly { x: number; y: number }[], open: (x: number, y: number) => boolean): Run[] {
  const runs: Run[] = [];
  const ys = [...new Set(tiles.map((t) => t.y))].sort((a, b) => a - b);
  for (const y of ys) {
    const xs = tiles.filter((t) => t.y === y && open(t.x, y)).map((t) => t.x).sort((a, b) => a - b);
    let start: number | null = null;
    xs.forEach((x, i) => {
      if (start === null) start = x;
      if (xs[i + 1] !== x + 1) {
        runs.push({ y, from: start, to: x });
        start = null;
      }
    });
  }
  return runs;
}

/** Whether `text` at `scale` fits a run, with a quarter tile clear at each end. */
const fits = (text: string, scale: number, run: Run): boolean => textPx(text) * scale <= (run.to - run.from + 1) * TILE_SPAN - TILE_SPAN / 2;

function signFor(plan: FloorPlan, name: string, covered: Set<string>, standing: Set<string>, chairs: Set<string>, blocked: (x: number, y: number) => boolean): RoomSign | null {
  const own: { x: number; y: number }[] = [];
  const room = plan.rooms.find((r) => r.name === name)!;
  for (const q of [room.rect, ...(room.more ?? [])])
    for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) if (roomAt(plan, x, y) === name) own.push({ x, y });
  if (own.length < MIN_SIGN_TILES) return null;
  const mine = new Set(own.map((t) => `${t.x},${t.y}`));
  const open = (x: number, y: number): boolean => mine.has(`${x},${y}`) && !covered.has(`${x},${y}`) && !blocked(x, y);
  const cx = own.reduce((n, t) => n + t.x, 0) / own.length + 0.5;
  const cy = own.reduce((n, t) => n + t.y, 0) / own.length + 0.5;
  const text = name.toUpperCase();
  // In the iso view, whatever stands one or two rows in front of the words (y + 1, y + 2; the
  // screen runs down-left as y grows) covers their lower half, and so does the room's front wall.
  const FRONT: ReadonlyArray<readonly [number, number]> = [[-1, 1], [0, 1], [1, 1], [0, 2], [1, 2], [2, 2]];
  const shadeAt = (x: number, y: number): number => {
    // A wall stands about two rows tall on screen: one just in front (the room's edge, or a wall
    // across the room such as a server room's) hides the words outright. Two rows in front, a low
    // interior wall barely clips them, but the tall glazed facade hides them.
    const wallAt = (wx: number, wy: number): boolean => !mine.has(`${wx},${wy}`) || (blocked(wx, wy) && !covered.has(`${wx},${wy}`));
    if (FRONT.some(([dx, dy]) => dy === 1 && wallAt(x + dx, y + 1))) return 2;
    if (!inside(x, y + 2)) return 1.5;
    if (FRONT.some(([dx, dy]) => dy === 2 && wallAt(x + dx, y + 2))) return 0.2;
    if (FRONT.some(([dx, dy]) => standing.has(`${x + dx},${y + dy}`))) return 1;
    return chairs.has(`${x},${y + 1}`) || chairs.has(`${x + 1},${y + 1}`) ? 0.4 : 0;
  };
  const inside = (x: number, y: number): boolean => plan.outline.some((r) => inRect(r, x, y));
  const runs = runsOf(own, open);
  for (const scale of [2, 1] as const) {
    const half = (textPx(text) * scale) / TILE_SPAN / 2 + 0.25;
    let best: { x: number; run: Run; score: number } | null = null;
    for (const run of runs.filter((r) => fits(text, scale, r))) {
      // Every half-tile position along the run, and the one nearest the room's middle.
      const lo = run.from + half;
      const hi = run.to + 1 - half;
      const xs = [Math.min(Math.max(cx, lo), hi), hi];
      for (let x = lo; x <= hi; x += 0.5) xs.push(x);
      for (const x of xs) {
        const tiles = [];
        for (let t = Math.floor(x - half + 0.25); t <= Math.floor(x + half - 0.26); t++) tiles.push(t);
        const shade = tiles.reduce((n, t) => n + shadeAt(t, run.y), 0) / tiles.length;
        const score = Math.hypot(x - cx, run.y + 0.5 - cy) + 20 * shade;
        if (!best || score < best.score) best = { x, run, score };
      }
    }
    if (best) return { name, x: best.x, y: best.run.y + 0.5, scale, from: best.run.from, to: best.run.to };
  }
  return null;
}

/** A floor name for every labelled room (not corridors, not rooms below MIN_SIGN_TILES). */
export function roomSigns(plan: FloorPlan, blocked: (x: number, y: number) => boolean): RoomSign[] {
  const covered = coveredSet(plan);
  const standing = standingSet(plan);
  const chairs = chairSet(plan);
  return plan.rooms
    .filter((r) => !/corridor/i.test(r.name) && !r.outdoor)
    .map((r) => signFor(plan, r.name, covered, standing, chairs, blocked))
    .filter((s): s is RoomSign => s !== null);
}
