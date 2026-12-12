import { DESKS, HIRE_SEATS } from '../core/building';
import type { Dir, Slot } from '../core/office';
import type { Tile } from '../core/path';
import { nearestFree } from '../core/occupancy';

/**
 * Choosing where to stand next to someone (UI-17). A free tile squeezed between two pieces of
 * furniture on one axis (the gap between two armchairs, a desk and a shelf) is legal to walk, but a
 * person standing there is drawn overlapping both pieces and reads as standing inside them. Such
 * tiles are used only when nothing else is free. Pure.
 */

type Blocked = (x: number, y: number) => boolean;

export function pinched(t: Tile, blocked: Blocked): boolean {
  return (blocked(t.x - 1, t.y) && blocked(t.x + 1, t.y)) || (blocked(t.x, t.y - 1) && blocked(t.x, t.y + 1));
}

/** The best spot to walk to from `from`: open before pinched, then nearest (Manhattan). */
export function nearSpot<T extends Tile & { readonly face: Dir }>(spots: readonly T[], from: Tile, blocked: Blocked): T | undefined {
  const dist = (s: Tile): number => Math.abs(s.x - from.x) + Math.abs(s.y - from.y);
  const cost = (s: T): number => (pinched(s, blocked) ? 1000 : 0) + dist(s);
  return [...spots].sort((a, b) => cost(a) - cost(b))[0];
}

/** A chair tile (a hire seat or a desk seat): only someone sitting down belongs on one (UI-19). */
export function isChair(t: Tile): boolean {
  return HIRE_SEATS.some((s) => s.x === t.x && s.y === t.y) || DESKS.some((d) => d.seat.x === t.x && d.seat.y === t.y);
}

/** The free tile nearest `target` (a desk seat, say), facing it; null when none is within reach. */
export function spotFacing(target: Tile, blocked: (t: Tile) => boolean, taken: (t: Tile) => boolean): Slot | null {
  const spot = nearestFree(target, blocked, taken, 4);
  if (!spot) return null;
  const dx = target.x - spot.x;
  const dy = target.y - spot.y;
  const face: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  return { ...spot, face };
}
