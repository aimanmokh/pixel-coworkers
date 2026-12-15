/**
 * The boss's body on the floor (Walk as Boss): a circle in tile units that may not overlap a
 * blocked tile. It moves in small sub-steps and slides along whatever it walks into, so it never
 * cuts a corner or squeezes between two tiles touching at a corner; a straight line is "clear"
 * when the whole body fits along it. Positions are in tiles: tile (x, y) spans [x, x+1) x [y, y+1),
 * its centre is (x + 0.5, y + 0.5). Passers-by outside (`others`) hold no tile: they are round, and
 * the body goes round them. Pure.
 */

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Is the tile at (x, y) shut to the body (wall, furniture, someone standing there)? */
export type Solid = (x: number, y: number) => boolean;

/** The boss's body radius, in tiles: fits a one-tile doorway with room to spare. */
export const BODY_R = 0.3;
/** Closest the boss comes to a passer-by, middle to middle, in tiles. */
export const PERSON_GAP = 0.5;
/** Ways to turn aside for someone in the way, gentlest first (radians). */
const TURNS = [Math.PI / 6, Math.PI / 3, Math.PI / 2] as const;
/** Longest sub-step, in tiles: well under the body radius, so nothing is tunnelled through. */
const SUB_STEP = 0.05;
/** How finely a line of sight is sampled, in tiles. */
const SIGHT_STEP = 0.05;
const EPS = 1e-9;

/** How deep the body at `p` sinks into the blocked tiles round it (0 or less: clear of them). */
export function overlap(p: Point, r: number, solid: Solid): number {
  let worst = -Infinity;
  for (let ty = Math.floor(p.y - r); ty <= Math.floor(p.y + r); ty += 1) {
    for (let tx = Math.floor(p.x - r); tx <= Math.floor(p.x + r); tx += 1) {
      if (solid(tx, ty)) worst = Math.max(worst, depthInto(p, r, tx, ty));
    }
  }
  return worst === -Infinity ? -r : worst;
}

/** The depth of a circle in one tile square: r minus the distance to it, more once the centre is inside. */
function depthInto(p: Point, r: number, tx: number, ty: number): number {
  const cx = Math.min(Math.max(p.x, tx), tx + 1);
  const cy = Math.min(Math.max(p.y, ty), ty + 1);
  const d = Math.hypot(p.x - cx, p.y - cy);
  if (d > 0) return r - d;
  return r + Math.min(p.x - tx, tx + 1 - p.x, p.y - ty, ty + 1 - p.y);
}

/** How deep the body at `p` is into the nearest of `others` (0 or less: clear of them all). */
function crowding(p: Point, others: readonly Point[]): number {
  let worst = -Infinity;
  for (const o of others) worst = Math.max(worst, PERSON_GAP - Math.hypot(o.x - p.x, o.y - p.y));
  return worst;
}

/** May the body go from `from` to `to`? Clear, or (already overlapping someone) no deeper in. */
function allowed(from: Point, to: Point, r: number, solid: Solid, others: readonly Point[]): boolean {
  if (others.length > 0) {
    const near = crowding(to, others);
    if (near > EPS && near > crowding(from, others) + EPS) return false;
  }
  const next = overlap(to, r, solid);
  return next <= EPS || next <= overlap(from, r, solid) + EPS;
}

/** Move the body by `delta`, in sub-steps, sliding along anything in the way and round anyone (`others`). */
export function slide(from: Point, delta: Point, r: number, solid: Solid, others: readonly Point[] = []): Point {
  const n = Math.max(1, Math.ceil(Math.hypot(delta.x, delta.y) / SUB_STEP));
  const step = { x: delta.x / n, y: delta.y / n };
  let p = from;
  for (let i = 0; i < n; i += 1) {
    const next = subStep(p, step, r, solid, others);
    if (next === p) break;
    p = next;
  }
  return p;
}

/** One sub-step: straight on, else along whichever single axis is open and longer, else stay. */
function subStep(p: Point, step: Point, r: number, solid: Solid, others: readonly Point[]): Point {
  const full = { x: p.x + step.x, y: p.y + step.y };
  if (allowed(p, full, r, solid, others)) return full;
  const round = others.length > 0 ? stepRound(p, step, r, solid, others) : null;
  if (round) return round;
  const alongX = { x: p.x + step.x, y: p.y };
  const alongY = { x: p.x, y: p.y + step.y };
  const tries = Math.abs(step.x) >= Math.abs(step.y) ? [alongX, alongY] : [alongY, alongX];
  return tries.find((t) => (t.x !== p.x || t.y !== p.y) && allowed(p, t, r, solid, others)) ?? p;
}

/** Turn aside just enough to pass the nearest person in the way, on the side they leave free; null if it is not a person. */
function stepRound(p: Point, step: Point, r: number, solid: Solid, others: readonly Point[]): Point | null {
  const len = Math.hypot(step.x, step.y);
  const gap = (o: Point): number => Math.hypot(o.x - p.x, o.y - p.y);
  const who = others.reduce((a, b) => (gap(b) < gap(a) ? b : a));
  if (gap(who) > PERSON_GAP + len + EPS) return null;
  const side = step.x * (who.y - p.y) - step.y * (who.x - p.x) > 0 ? -1 : 1;
  for (const turn of [...TURNS.map((a) => a * side), ...TURNS.map((a) => -a * side)]) {
    const to = { x: p.x + step.x * Math.cos(turn) - step.y * Math.sin(turn), y: p.y + step.x * Math.sin(turn) + step.y * Math.cos(turn) };
    if (allowed(p, to, r, solid, others)) return to;
  }
  return null;
}

/** Can the whole body walk straight from `a` to `b` without touching a blocked tile? */
export function clearLine(a: Point, b: Point, r: number, solid: Solid): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / SIGHT_STEP));
  for (let i = 0; i <= n; i += 1) {
    const p = { x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n };
    if (overlap(p, r, solid) > EPS) return false;
  }
  return true;
}

/**
 * String-pull a path of points: from each kept point, jump to the furthest later point in clear
 * sight, so the boss walks straight where it can and cuts clean diagonals round obstacles. If
 * not even the next point is in sight, it is kept anyway (the walk slides there).
 */
export function stringPull(points: readonly Point[], r: number, solid: Solid): Point[] {
  if (points.length <= 2) return [...points];
  const out: Point[] = [points[0]!];
  for (let i = 0; i < points.length - 1; ) {
    let j = points.length - 1;
    while (j > i + 1 && !clearLine(points[i]!, points[j]!, r, solid)) j -= 1;
    out.push(points[j]!);
    i = j;
  }
  return out;
}
