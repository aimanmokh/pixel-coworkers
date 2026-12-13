import type { FloorPlan } from './floorplan';
import { WALL_ROWS, wallSegments, type WallTile } from './office';
import { boundsOf, frameFor } from './layout-doc/orient';
import type { Grid, Tile } from './path';
import { blockingTiles, rectTiles } from './plan-derive';

/**
 * A plan as a walkable grid: its footprint, minus interior walls (doorways stay open) and
 * furniture that blocks. Pure, so the server can check a layout the same way the page walks it.
 */

export interface PlanGrid {
  readonly grid: Grid;
  readonly walls: readonly WallTile[];
  inside(x: number, y: number): boolean;
}

const key = (t: Tile): string => `${t.x},${t.y}`;

export function planGrid(plan: FloorPlan): PlanGrid {
  const outline = new Set(plan.outline.flatMap(rectTiles).map(key));
  // The frame round the footprint (COLS x ROWS for the shipped office); larger or turned buildings get a larger one
  const { cols: COLS, rows: ROWS } = frameFor(boundsOf(plan.outline));
  const walls = wallSegments(plan.wallRuns, plan.doorways);
  const blockedTiles = new Set([...blockingTiles(plan.furniture), ...walls.filter((w) => !w.door).map(key)]);
  const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < COLS && y < ROWS && outline.has(`${x},${y}`);
  const blocked = (x: number, y: number): boolean => {
    if (x <= 0 || x >= COLS - 1 || y < WALL_ROWS || y >= ROWS - 1) return true;
    return !inside(x, y) || blockedTiles.has(`${x},${y}`);
  };
  return { grid: { w: COLS, h: ROWS, blocked }, walls, inside };
}

/** Every open tile reachable on foot from `start` (4-connected flood fill). */
export function reachableFrom(grid: Grid, start: Tile): Set<string> {
  const seen = new Set<string>();
  if (grid.blocked(start.x, start.y)) return seen;
  const queue: Tile[] = [start];
  seen.add(key(start));
  for (let i = 0; i < queue.length; i++) {
    const t = queue[i]!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const n = { x: t.x + dx, y: t.y + dy };
      if (seen.has(key(n)) || grid.blocked(n.x, n.y)) continue;
      seen.add(key(n));
      queue.push(n);
    }
  }
  return seen;
}
