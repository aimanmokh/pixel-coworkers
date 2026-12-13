import type { PlanTransform } from '../layout-doc/orient';
import type { LayoutDoc, Rect, Tile } from '../layout-doc/types';
import { wallSegments } from '../office';
import { rectTiles } from '../plan-derive';

/**
 * Pointer maths and snapping, all pure. The canvas gives a fractional WORLD tile; `planPoint`
 * turns it into a fractional PLAN position for any building orientation. Grid snap is whole
 * tiles; `wallSnap` adds the "flush against the wall" pull for pieces dropped one tile short.
 */

/** A fractional world position as a fractional plan position (the inverse of the plan transform). */
export function planPoint(t: PlanTransform, wx: number, wy: number): [number, number] {
  const cell = { x: Math.floor(wx), y: Math.floor(wy) };
  const o = t.toPlan(cell);
  const ex = t.toPlan({ x: cell.x + 1, y: cell.y });
  const ey = t.toPlan({ x: cell.x, y: cell.y + 1 });
  const u = wx - cell.x - 0.5;
  const v = wy - cell.y - 0.5;
  return [o.x + 0.5 + u * (ex.x - o.x) + v * (ey.x - o.x), o.y + 0.5 + u * (ex.y - o.y) + v * (ey.y - o.y)];
}

export const snapTile = ([x, y]: readonly [number, number]): Tile => ({ x: Math.floor(x), y: Math.floor(y) });

/** The top-left tile that puts a w x h box's middle under a fractional position. */
export function centredOrigin([x, y]: readonly [number, number], w: number, h: number): Tile {
  return { x: Math.round(x - w / 2), y: Math.round(y - h / 2) };
}

const key = (t: Tile): string => `${t.x},${t.y}`;

/** Tiles a piece cannot stand on: outside the footprint, or a solid interior wall. */
export function blockedTiles(doc: LayoutDoc): (t: Tile) => boolean {
  const inside = new Set(doc.footprint.flatMap(rectTiles).map(key));
  const walls = new Set(wallSegments(doc.walls, doc.doorways).filter((w) => !w.door).map(key));
  return (t) => !inside.has(key(t)) || walls.has(key(t));
}

const side = (r: Rect, dx: number, dy: number, d: number): Tile[] =>
  dx !== 0
    ? Array.from({ length: r.h }, (_, i) => ({ x: dx > 0 ? r.x + r.w - 1 + d : r.x - d, y: r.y + i }))
    : Array.from({ length: r.w }, (_, i) => ({ x: r.x + i, y: dy > 0 ? r.y + r.h - 1 + d : r.y - d }));

/** One axis: a shift of +-1 when the box's side is a one-tile gap from a wall, else 0. */
function pull(r: Rect, blocked: (t: Tile) => boolean, axis: 'x' | 'y'): number {
  for (const s of [-1, 1]) {
    const [dx, dy] = axis === 'x' ? [s, 0] : [0, s];
    if (side(r, dx, dy, 1).some(blocked)) return 0;
    if (side(r, dx, dy, 2).some(blocked)) return s;
  }
  return 0;
}

/** The shift that puts a box flush against a wall it is one tile short of, per axis. */
export function wallSnap(doc: LayoutDoc, r: Rect, blocked: (t: Tile) => boolean = blockedTiles(doc)): [number, number] {
  if (rectTiles(r).some(blocked)) return [0, 0];
  return [pull(r, blocked, 'x'), pull(r, blocked, 'y')];
}
