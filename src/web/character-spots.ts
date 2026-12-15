import { GRID, noWaiting } from '../core/building';
import type { Slot } from '../core/office';
import { nearestFree } from '../core/occupancy';
import type { Tile } from '../core/path';
import { reachableFrom } from '../core/plan-grid';
import { bossSideSpot, faceToward, type BossAt } from './boss-visit';
import { NEIGHBOURS } from './character-geometry';
import { gridRound } from './character-walk';
import { doorWaitSpot } from './door-wait';
import { besideSomeone, isChair, nearSpot, spotFacing } from './near-spot';

/**
 * Where a person stands to see someone (a colleague, a lead at their desk, the boss on foot) or
 * steps aside to: open floor, never a chair or a tile nobody waits on, one person to a tile.
 * `occupied` says whether someone else stands on, or has claimed, a tile.
 */

type Occupied = (t: Tile) => boolean;

const wall = (t: Tile): boolean => GRID.blocked(t.x, t.y);
const unfit = (occupied: Occupied) => (t: Tile): boolean => isChair(t) || noWaiting(t.x, t.y) || occupied(t);

/** A free tile beside a colleague at `t`, facing them: roomy before crowded, then nearest to `from`. */
export function spotBeside(t: Tile, from: Tile, occupied: Occupied): Slot | undefined {
  const spots = NEIGHBOURS.map(([dx, dy, face]) => ({ x: t.x + dx, y: t.y + dy, face })).filter((s) => !wall(s) && !unfit(occupied)(s));
  return nearSpot(spots, from, GRID.blocked, (s) => besideSomeone(s, occupied, t));
}

/** A free tile by a desk seat, facing it (a helper handing a report to their lead). */
export function spotAtDesk(seat: Tile, occupied: Occupied): Slot | null {
  return spotFacing(seat, wall, unfit(occupied), occupied);
}

/** A free tile beside the boss on foot, facing them (boss-visit.ts), or by the street door while they are outside. */
export function spotByBoss(boss: BossAt, from: Tile, occupied: Occupied): Slot | null {
  if (boss.outside) return doorWaitSpot(occupied);
  const open = (t: Tile): boolean => !wall(t) && !isChair(t) && ((t.x === boss.x && t.y === boss.y) || !occupied(t));
  // On their own side of the boss: nobody walks through the boss to a spot beyond them
  const near = reachableFrom(gridRound(boss), from);
  const beyond = (t: Tile): boolean => unfit(occupied)(t) || !near.has(`${t.x},${t.y}`);
  return bossSideSpot(boss, from, wall, beyond, open) ?? bossSideSpot(boss, from, wall, unfit(occupied), open);
}

/** Already next to the boss: see them from here (when the way to a better spot leads through them); else null. */
export function besideBoss(boss: BossAt, at: Tile): Slot | null {
  if (boss.outside || Math.abs(boss.x - at.x) + Math.abs(boss.y - at.y) !== 1 || unfit(() => false)(at)) return null;
  return { ...at, face: faceToward(at, boss) };
}

/** The nearest free tile to step aside onto; waiting for the boss by the street door, another place to wait there. */
export function spotAside(from: Tile, occupied: Occupied, byDoor = false): Tile | null {
  if (byDoor) return doorWaitSpot(occupied);
  return nearestFree(from, wall, unfit(occupied));
}
