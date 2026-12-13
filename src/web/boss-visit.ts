import type { Dir, Slot } from '../core/office';
import type { Tile } from '../core/path';
import { besideSomeone, nearSpot, spotFacing } from './near-spot';

/**
 * Errands to the boss while the boss is up and about (Walk as Boss): reports, questions and the
 * boss-desk queue go to where the boss stands, not to the empty desk. Agents stand on a free tile
 * next to the boss, facing them, fan out round them when several come, and follow when the boss
 * walks off. When the boss sits back down, the errand goes back to the desk. Pure.
 */

type TileTest = (t: Tile) => boolean;

const SIDES: readonly (readonly [number, number])[] = [[0, 1], [-1, 0], [1, 0], [0, -1]];
const reach = (a: Tile, b: Tile): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;

function faceToward(from: Tile, to: Tile): Dir {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

/**
 * Where to stand to see the boss at `boss`, coming from `from`: a free tile beside them (roomy
 * before next to someone, then nearest), else the nearest free tile further out (a queue), facing
 * the boss. `taken` covers people, the boss, chairs and tiles nobody waits on. Null if none.
 */
export function bossSideSpot(boss: Tile, from: Tile, blocked: TileTest, taken: TileTest): Slot | null {
  const beside = SIDES.map(([dx, dy]) => ({ x: boss.x + dx, y: boss.y + dy }))
    .filter((t) => !blocked(t) && !taken(t))
    .map((t) => ({ ...t, face: faceToward(t, boss) }));
  const best = nearSpot(beside, from, (x, y) => blocked({ x, y }), (t) => besideSomeone(t, taken, boss));
  return best ?? spotFacing(boss, blocked, taken, taken);
}

/** Where an errand to the boss stands. */
export interface VisitState {
  /** The boss's tile while on foot in the mode; null while seated (or heading back to the desk). */
  readonly boss: Tile | null;
  /** The boss tile the agent last set out for; null while going to the desk. */
  readonly visiting: Tile | null;
  /** Where the agent stands, or the tile they are walking to. */
  readonly heading: Tile;
  /** Already there and giving the report or asking. */
  readonly presented: boolean;
}

export type VisitStep = { readonly kind: 'stay' } | { readonly kind: 'desk' } | { readonly kind: 'boss'; readonly at: Tile };

const STAY: VisitStep = { kind: 'stay' };

/** What an agent on an errand to the boss does this frame. */
export function nextVisit(s: VisitState): VisitStep {
  if (!s.boss) return s.visiting && !s.presented ? { kind: 'desk' } : STAY;
  if (!s.visiting) return s.presented ? STAY : { kind: 'boss', at: s.boss };
  if (same(s.boss, s.visiting) || reach(s.heading, s.boss) <= 1) return STAY;
  return { kind: 'boss', at: s.boss };
}
