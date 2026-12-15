import { BOSS_SEAT, DOOR, GRID, insideFloor, noWaiting, onPlanApplied } from '../core/building';
import type { Slot } from '../core/office';
import { nearestFree } from '../core/occupancy';
import { findPath, type Tile } from '../core/path';
import { faceToward, type BossAt } from './boss-visit';
import { besideSomeone, isChair, pinched } from './near-spot';

/**
 * Agents who need the boss while the boss is out on the street (Walk as Boss) wait just inside the
 * street door: on open floor a few steps from it, facing it, never on the way in, and never where
 * they would wall off part of the floor between them, so the boss can always get back past them
 * and go anywhere. The places are worked out once per applied plan.
 */

/** Waiting places are at most this many steps from the door. */
const REACH = 12;
/** The two-tile lane in from the door kept free, this many rows deep. */
const LANE_ROWS = 4;

const key = (t: Tile): string => `${t.x},${t.y}`;
const inStreetDoor = (t: Tile): boolean => t.y === DOOR.y && (t.x === DOOR.x || t.x === DOOR.x + 1);

/** Where errands find the boss on foot at `t`: the street door while they are out (or in the door), else that tile. */
export function bossPlace(t: Tile | null): BossAt | null {
  if (!t) return null;
  return insideFloor(t.x, t.y) && !inStreetDoor(t) ? t : { x: DOOR.x, y: DOOR.y, outside: true };
}

/** Back inside, the boss counts as still coming in until this far from the door (tiles, along the grid), or stood still this long. */
const COMING_IN_TILES = 8;
const STOPPED_MS = 400;

/**
 * Where errands find the boss, frame by frame. A boss on their way in from the street is let
 * through first: those at the door stay put until the boss stops or is well past them, instead of
 * all stepping into the doorway at once and shutting the boss out.
 */
export class BossWhereabouts {
  at: BossAt | null = null;
  private stillSince: number | null = null;

  /** `tile`: the boss's tile while on foot in the mode, else null; `walking`: on the move, or trying to be. */
  update(tile: Tile | null, walking: boolean, now: number): void {
    const next = bossPlace(tile);
    this.stillSince = walking ? null : (this.stillSince ?? now);
    if (next && !next.outside && this.at?.outside && this.comingIn(next, now)) return;
    this.at = next;
  }

  private comingIn(t: Tile, now: number): boolean {
    const stopped = this.stillSince !== null && now - this.stillSince >= STOPPED_MS;
    return !stopped && Math.abs(t.x - DOOR.x) + Math.abs(t.y - DOOR.y) < COMING_IN_TILES;
  }
}

/** The floor the boss comes in over: the lane from the door and the way on to the boss desk. */
function wayIn(): Set<string> {
  const lane = Array.from({ length: LANE_ROWS }, (_, i) => [{ x: DOOR.x, y: DOOR.y - i }, { x: DOOR.x + 1, y: DOOR.y - i }]).flat();
  const desk = nearestFree(BOSS_SEAT, (t) => GRID.blocked(t.x, t.y), (t) => t.x === BOSS_SEAT.x && t.y === BOSS_SEAT.y, 2);
  const path = (desk && findPath(GRID, DOOR, desk)) ?? [];
  return new Set([...lane, ...path].map(key));
}

/** Open floor within REACH steps of the door, nearest first. */
function nearDoor(): Tile[] {
  const seen = new Set([key(DOOR)]);
  const out: Tile[] = [];
  let ring: Tile[] = [DOOR];
  for (let d = 0; d < REACH; d++) {
    ring = ring.flatMap((t) => [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => ({ x: t.x + dx!, y: t.y + dy! }))).filter((t) => {
      if (seen.has(key(t)) || GRID.blocked(t.x, t.y)) return false;
      seen.add(key(t));
      return true;
    });
    out.push(...ring);
  }
  return out;
}

/** The eight tiles round one, in order round it. */
const ROUND = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]] as const;

/** Someone standing on `t` leaves its open neighbours joined to each other round it, so no way through is closed. */
function leavesWayRound(t: Tile, open: (t: Tile) => boolean): boolean {
  const free = ROUND.map(([dx, dy]) => open({ x: t.x + dx, y: t.y + dy }));
  // Walks take no diagonal steps: a run of open tiles round `t` counts once if it has a side neighbour (the even ones)
  const start = free.indexOf(false);
  if (start < 0) return true;
  let runs = 0;
  let side = false;
  for (let i = 1; i <= ROUND.length; i++) {
    const at = (start + i) % ROUND.length;
    if (free[at] && at % 2 === 0) side = true;
    if (free[at]) continue;
    if (side) runs += 1;
    side = false;
  }
  return runs <= 1;
}

/** The tiles, best first, that can all be stood on at once without closing a way through. */
function togetherClear(tiles: readonly Tile[]): Tile[] {
  const taken = new Set<string>();
  const floor = (t: Tile): boolean => !GRID.blocked(t.x, t.y) && !taken.has(key(t));
  return tiles.filter((t) => {
    // Coworkers may walk over an empty chair, the boss never does: the way stays open for both
    const ok = leavesWayRound(t, floor) && leavesWayRound(t, (n) => floor(n) && !isChair(n));
    if (ok) taken.add(key(t));
    return ok;
  });
}

function waitTiles(): Slot[] {
  const clear = wayIn();
  const tiles = nearDoor().filter((t) => !clear.has(key(t)) && !isChair(t) && !noWaiting(t.x, t.y));
  const open = tiles.filter((t) => !pinched(t, GRID.blocked));
  const tight = tiles.filter((t) => pinched(t, GRID.blocked));
  return togetherClear([...open, ...tight]).map((t) => ({ ...t, face: faceToward(t, DOOR) }));
}

let places: readonly Slot[] | null = null;
onPlanApplied(() => {
  places = null;
});

/** The places to wait, best first. */
export function doorWaitTiles(): readonly Slot[] {
  places ??= waitTiles();
  return places;
}

/** A free place to wait by the door: with room round it first, else any; null if all are taken. */
export function doorWaitSpot(occupied: (t: Tile) => boolean): Slot | null {
  const free = doorWaitTiles().filter((t) => !occupied(t));
  return free.find((t) => !besideSomeone(t, occupied)) ?? free[0] ?? null;
}
