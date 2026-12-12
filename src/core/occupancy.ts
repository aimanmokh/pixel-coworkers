import type { Tile } from './path';

/**
 * One person to a tile (docs/STANDARD.md, "bodies are believable"). Where someone has to be put
 * down without walking there (stepping in at the door, appearing after a layout change, a puff
 * when no path exists), these choose a tile nobody else holds. Pure.
 */

type TileTest = (t: Tile) => boolean;

const STEPS: readonly Tile[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];
const key = (t: Tile): string => `${t.x},${t.y}`;

/**
 * The nearest tile to `from` (walking distance, through open floor) that is open and not taken,
 * or null if there is none within `reach` steps. `from` itself counts when it is free.
 */
export function nearestFree(from: Tile, blocked: TileTest, taken: TileTest, reach = 8): Tile | null {
  const seen = new Set([key(from)]);
  let ring: Tile[] = [from];
  for (let d = 0; d <= reach && ring.length > 0; d++) {
    const hit = ring.find((t) => !blocked(t) && !taken(t));
    if (hit) return hit;
    ring = ring.flatMap((t) => STEPS.map((s) => ({ x: t.x + s.x, y: t.y + s.y }))).filter((n) => {
      if (seen.has(key(n)) || blocked(n)) return false;
      seen.add(key(n));
      return true;
    });
  }
  return null;
}

/**
 * Where someone appearing at `at` is put down: there if it is free; if it is the street door and
 * someone holds it, nowhere yet (they wait outside); otherwise the nearest free tile.
 */
export function entrySpot(at: Tile, door: Tile, blocked: TileTest, taken: TileTest): Tile | null {
  if (!taken(at)) return at;
  if (at.x === door.x && at.y === door.y) return null;
  return nearestFree(at, blocked, taken);
}
