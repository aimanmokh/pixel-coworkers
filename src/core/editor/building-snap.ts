import type { LayoutDoc, Rect, Side, Tile } from '../layout-doc/types';
import { blockedTiles } from './snap';

/**
 * Wall snapping for the building tools (EditorApi.snap.walls): a wall line or a room side that
 * stops one tile short of a wall or the outer wall is pulled to meet it, so drawing never leaves a
 * one-tile sliver or a wall ending in mid-air. Anything already touching, or further off, stays.
 */

const step = (t: Tile, side: Side, n: number): Tile =>
  side === 'north' ? { x: t.x, y: t.y - n } : side === 'south' ? { x: t.x, y: t.y + n } : side === 'west' ? { x: t.x - n, y: t.y } : { x: t.x + n, y: t.y };

/** Tiles just outside one side of a rect, `n` tiles out. */
function beyond(r: Rect, side: Side, n: number): Tile[] {
  if (side === 'north' || side === 'south') {
    const y = side === 'north' ? r.y - n : r.y + r.h - 1 + n;
    return Array.from({ length: r.w }, (_, i) => ({ x: r.x + i, y }));
  }
  const x = side === 'west' ? r.x - n : r.x + r.w - 1 + n;
  return Array.from({ length: r.h }, (_, i) => ({ x, y: r.y + i }));
}

/** Is this side one free tile short of something solid? */
function oneShort(blocked: (t: Tile) => boolean, near: readonly Tile[], far: readonly Tile[]): boolean {
  return !near.some(blocked) && far.some(blocked);
}

/** A room rect with every side that is one tile short of a wall or the outer wall grown to meet it. */
export function snapRoomRect(doc: LayoutDoc, r: Rect): Rect {
  const blocked = blockedTiles(doc);
  const grow = (side: Side): number => (oneShort(blocked, beyond(r, side, 1), beyond(r, side, 2)) ? 1 : 0);
  const [n, s, w, e] = [grow('north'), grow('south'), grow('west'), grow('east')];
  return { x: r.x - w, y: r.y - n, w: r.w + w + e, h: r.h + n + s };
}

/**
 * A straight wall line (from, to) with each end pulled one tile on when that closes a one-tile gap
 * to a wall or the outer wall. The line runs along whichever axis it moves further on (as lineTiles).
 */
export function snapWallLine(doc: LayoutDoc, from: Tile, to: Tile): [Tile, Tile] {
  const blocked = blockedTiles(doc);
  const alongX = Math.abs(to.x - from.x) >= Math.abs(to.y - from.y);
  const a = { x: from.x, y: from.y };
  const b = alongX ? { x: to.x, y: from.y } : { x: from.x, y: to.y };
  const lowFirst = alongX ? a.x <= b.x : a.y <= b.y;
  const [lo, hi] = lowFirst ? [a, b] : [b, a];
  const [down, up]: [Side, Side] = alongX ? ['west', 'east'] : ['north', 'south'];
  const pull = (t: Tile, side: Side): Tile => (oneShort(blocked, [step(t, side, 1)], [step(t, side, 2)]) ? step(t, side, 1) : t);
  const [lo2, hi2] = [pull(lo, down), pull(hi, up)];
  return lowFirst ? [lo2, hi2] : [hi2, lo2];
}
