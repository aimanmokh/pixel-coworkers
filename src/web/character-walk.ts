import { GRID } from '../core/building';
import { TILE, type Dir } from '../core/office';
import type { StreetWalk } from './commute';
import { findPath, type Grid, type Tile } from '../core/path';
import type { SimContext } from './character-types';

/** Making way on the floor: who waits, who goes round, and when someone finally squeezes past. */

/** The boss's id in the crowd when you walk the office as the Boss: nobody squeezes past the boss. */
export const BOSS_ID = 'boss';

/** The office floor with one tile shut: where the boss stands. */
export const gridRound = (shut: Tile): Grid => ({ ...GRID, blocked: (x, y) => (x === shut.x && y === shut.y) || GRID.blocked(x, y) });

export interface Yielding {
  /** Since when the walker has been held up, null while the way is clear. */
  blockedSince: number | null;
  rerouted: number;
}

export interface Walker {
  readonly sid: string;
  readonly tile: Tile;
  readonly path: readonly Tile[];
  lookAt(x: number, y: number, ms: number, now: number): void;
}

/**
 * Ask for the next tile. If someone is in the way: wait a beat and look at them, then find
 * another way round, and only as a last resort squeeze past. Returns whether to step, and a
 * detour when one was found.
 */
export function claimNext(y: Yielding, me: Walker, target: Tile, now: number, sim: SimContext): { ok: boolean; path?: Tile[] } {
  if (sim.crowd.tryStep(me.sid, target)) {
    y.blockedSince = null;
    y.rerouted = 0;
    return { ok: true };
  }
  y.blockedSince ??= now;
  const waited = now - y.blockedSince;
  const other = sim.locate(sim.crowd.blockerAt(target, me.sid) ?? '');
  if (other) me.lookAt(other.x, other.y, 300, now);
  // Already squeezed onto someone's tile: keep going rather than stand on top of them.
  const sharing = sim.crowd.isOccupied(me.tile, me.sid);
  // Walking behind someone going the same way: keep in step rather than dodge round them.
  if (!sharing && other && following(other, me.tile) && waited < FOLLOW_PATIENCE_MS) return { ok: false };
  // Someone standing still or stuck themselves will not clear the way: look for another way
  // sooner, and squeeze past sooner, so one knot never jams the whole floor.
  const stuck = !other || other.isStillOrStuck();
  const boss = sim.crowd.blockerAt(target, me.sid) === BOSS_ID;
  const rerouteAfter = stuck ? 600 : 1200;
  const squeezeAfter = stuck ? 1500 : 3500;
  if ((!sharing || boss) && waited > rerouteAfter * (y.rerouted + 1) && waited <= squeezeAfter && y.rerouted < 3) {
    y.rerouted += 1;
    const goal = me.path.at(-1)!;
    const detour = findPath({ ...GRID, blocked: (x, yy) => GRID.blocked(x, yy) || (x === target.x && yy === target.y) }, me.tile, goal);
    const better = detour && detour.length > 0 && detour.length <= me.path.length + 8;
    return better ? { ok: false, path: detour } : { ok: false };
  }
  if (!boss && (sharing || waited > squeezeAfter)) {
    sim.crowd.force(me.sid, me.tile);
    y.blockedSince = null;
    return { ok: true };
  }
  return { ok: false };
}

/** How long someone waits behind a walker going their way before treating them as in the way. */
const FOLLOW_PATIENCE_MS = 6000;

/** The blocker is on the move and not coming toward us (their next step is not onto our tile). */
function following(other: { arrived(): boolean; nextStep(): Tile | null }, mine: Tile): boolean {
  const next = other.nextStep();
  return !other.arrived() && next !== null && !(next.x === mine.x && next.y === mine.y);
}

/** Feet position (world px) of a point in tile coordinates (tile centres at .5), as feet() does for tiles. */
export const pointFeet = (p: { x: number; y: number }): { x: number; y: number } => ({ x: p.x * TILE, y: p.y * TILE + 6 });

/**
 * One frame of a walk off the grid (commute.ts): move `budget` px along the remaining points.
 * Returns the new position, the way they face and how far they went; marks the walk done at the end.
 */
export function stepAlong(walk: StreetWalk, at: { x: number; y: number }, from: number, budget: number): { x: number; y: number; dir: Dir | null; moved: number; next: number } {
  let { x, y } = at;
  let i = from;
  let dir: Dir | null = null;
  let moved = 0;
  while (budget > 0 && i < walk.pts.length) {
    const to = pointFeet(walk.pts[i]!);
    const dx = to.x - x;
    const dy = to.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.01) dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    const step = Math.min(dist, budget);
    if (dist > 0) {
      x += (dx / dist) * step;
      y += (dy / dist) * step;
    }
    moved += step;
    budget -= step;
    if (step >= dist) i += 1;
  }
  if (i >= walk.pts.length) {
    walk.done = true;
    dir = walk.face;
  }
  return { x, y, dir, moved, next: i };
}
