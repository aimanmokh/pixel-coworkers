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

/** The best spot to walk to from `from`: open before pinched, roomy before crowded, then nearest (Manhattan). */
export function nearSpot<T extends Tile & { readonly face: Dir }>(spots: readonly T[], from: Tile, blocked: Blocked, crowded: (t: Tile) => boolean = () => false): T | undefined {
  const dist = (s: Tile): number => Math.abs(s.x - from.x) + Math.abs(s.y - from.y);
  const cost = (s: T): number => (pinched(s, blocked) ? 1000 : 0) + (crowded(s) ? 100 : 0) + dist(s);
  return [...spots].sort((a, b) => cost(a) - cost(b))[0];
}

const SIDES: readonly Tile[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

/**
 * Someone already stands on a tile beside `t` (other than the person `t` is for): people standing
 * still keep a tile between them and fan out round what they came to, instead of bunching (PPL-11).
 */
export function besideSomeone(t: Tile, occupied: (t: Tile) => boolean, target?: Tile): boolean {
  return SIDES.some((d) => {
    const n = { x: t.x + d.x, y: t.y + d.y };
    return !(target && n.x === target.x && n.y === target.y) && occupied(n);
  });
}

/** A chair tile (a hire seat or a desk seat): only someone sitting down belongs on one (UI-19). */
export function isChair(t: Tile): boolean {
  return HIRE_SEATS.some((s) => s.x === t.x && s.y === t.y) || DESKS.some((d) => d.seat.x === t.x && d.seat.y === t.y);
}

/**
 * The free tile nearest `target` (a desk seat, say), facing it; null when none is within reach.
 * With `occupied`, a tile with nobody standing beside it wins over a nearer one that would bunch.
 */
export function spotFacing(target: Tile, blocked: (t: Tile) => boolean, taken: (t: Tile) => boolean, occupied?: (t: Tile) => boolean): Slot | null {
  const roomy = occupied ? nearestFree(target, blocked, (t) => taken(t) || besideSomeone(t, occupied, target), 4) : null;
  const spot = roomy ?? nearestFree(target, blocked, taken, 4);
  if (!spot) return null;
  const dx = target.x - spot.x;
  const dy = target.y - spot.y;
  const face: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  return { ...spot, face };
}

/** The eight tiles round one, in order round it. */
const ROUND = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]] as const;

/** Someone standing on `t` leaves its open neighbours joined to each other round it, so no way through is closed. */
export function keepsWayOpen(t: Tile, open: (t: Tile) => boolean): boolean {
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
