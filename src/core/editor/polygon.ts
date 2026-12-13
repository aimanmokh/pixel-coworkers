import type { Side } from '../layout-doc/types';
import type { Rect } from '../office';
import type { Tile } from '../path';

/**
 * Orthogonal-polygon maths on the tile grid, for the building tools (docs/EDITOR.md, builder 2).
 * A shape is a set of tiles (keys "x,y"); the document stores it as a union of rects, so every
 * edit goes rects -> tiles -> edit -> rects. All functions are pure and return new sets.
 */

export type TileSet = ReadonlySet<string>;

export const tileKey = (t: Tile): string => `${t.x},${t.y}`;

export function keyTile(k: string): Tile {
  const [x, y] = k.split(',').map(Number) as [number, number];
  return { x, y };
}

export const STEP: Readonly<Record<Side, Tile>> = { north: { x: 0, y: -1 }, east: { x: 1, y: 0 }, south: { x: 0, y: 1 }, west: { x: -1, y: 0 } };
const SIDES: readonly Side[] = ['north', 'east', 'south', 'west'];

export const neighbour = (t: Tile, side: Side): Tile => ({ x: t.x + STEP[side].x, y: t.y + STEP[side].y });

export function rectTileList(r: Rect): Tile[] {
  return Array.from({ length: r.w * r.h }, (_, i) => ({ x: r.x + (i % r.w), y: r.y + Math.floor(i / r.w) }));
}

export function tilesOf(rects: readonly Rect[]): Set<string> {
  return new Set(rects.flatMap(rectTileList).map(tileKey));
}

/** Tiles in reading order (rows top to bottom, each left to right). */
export function sortedTiles(tiles: TileSet): Tile[] {
  return [...tiles].map(keyTile).sort((a, b) => a.y - b.y || a.x - b.x);
}

/** Runs of consecutive tiles along `axis`, grouped by the other coordinate. */
export function runsOf(tiles: readonly Tile[], axis: 'x' | 'y'): { x: number; y: number; len: number }[] {
  const along = (t: Tile): number => (axis === 'x' ? t.x : t.y);
  const across = (t: Tile): number => (axis === 'x' ? t.y : t.x);
  const sorted = [...tiles].sort((a, b) => across(a) - across(b) || along(a) - along(b));
  const out: { x: number; y: number; len: number }[] = [];
  for (const t of sorted) {
    const last = out.at(-1);
    const sameLine = last !== undefined && across(last) === across(t);
    if (sameLine && along(last) + last.len === along(t)) out[out.length - 1] = { ...last, len: last.len + 1 };
    else if (!sameLine || along(last) + last.len < along(t)) out.push({ x: t.x, y: t.y, len: 1 });
  }
  return out;
}

/**
 * A union of rects covering exactly these tiles: each row split into runs, identical runs on
 * consecutive rows merged into one rect. Ordered by top row, then left column.
 */
export function rectsOf(tiles: TileSet): Rect[] {
  const done: Rect[] = [];
  let open = new Map<string, Rect>();
  const rows = runsOf(sortedTiles(tiles), 'x');
  for (const y of new Set(rows.map((r) => r.y))) {
    const next = new Map<string, Rect>();
    for (const run of rows.filter((r) => r.y === y)) {
      const k = `${run.x},${run.len}`;
      const prev = open.get(k);
      next.set(k, prev && prev.y + prev.h === y ? { ...prev, h: prev.h + 1 } : { x: run.x, y, w: run.len, h: 1 });
    }
    for (const [k, rect] of open) if (next.get(k)?.y !== rect.y) done.push(rect);
    open = next;
  }
  return [...done, ...open.values()].sort((a, b) => a.y - b.y || a.x - b.x);
}

export function unionRect(tiles: TileSet, r: Rect): Set<string> {
  return new Set([...tiles, ...rectTileList(r).map(tileKey)]);
}

export function subtractRect(tiles: TileSet, r: Rect): Set<string> {
  const cut = new Set(rectTileList(r).map(tileKey));
  return new Set([...tiles].filter((k) => !cut.has(k)));
}

export function intersect(a: TileSet, b: TileSet): Set<string> {
  return new Set([...a].filter((k) => b.has(k)));
}

/** Inclusive bounds of a non-empty set. */
export function boundsOfTiles(tiles: TileSet): { x0: number; y0: number; x1: number; y1: number } {
  const all = [...tiles].map(keyTile);
  return {
    x0: Math.min(...all.map((t) => t.x)),
    y0: Math.min(...all.map((t) => t.y)),
    x1: Math.max(...all.map((t) => t.x)),
    y1: Math.max(...all.map((t) => t.y)),
  };
}

export function spanOf(tiles: TileSet): { w: number; h: number } {
  if (tiles.size === 0) return { w: 0, h: 0 };
  const b = boundsOfTiles(tiles);
  return { w: b.x1 - b.x0 + 1, h: b.y1 - b.y0 + 1 };
}

/** Tiles reachable from `start` through tiles `open` accepts (4-connected). */
function flood(start: Tile, open: (t: Tile) => boolean): Set<string> {
  const seen = new Set([tileKey(start)]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    for (const side of SIDES) {
      const n = neighbour(queue[i]!, side);
      if (!seen.has(tileKey(n)) && open(n)) {
        seen.add(tileKey(n));
        queue.push(n);
      }
    }
  }
  return seen;
}

/** One piece: every tile touches another along a side, through the set. Empty is not connected. */
export function isConnected(tiles: TileSet): boolean {
  if (tiles.size === 0) return false;
  return flood(keyTile(tiles.values().next().value!), (t) => tiles.has(tileKey(t))).size === tiles.size;
}

/** Tiles enclosed by the shape but not in it (courtyards), in reading order. */
export function holesOf(tiles: TileSet): Tile[] {
  if (tiles.size === 0) return [];
  const b = boundsOfTiles(tiles);
  const box = (t: Tile): boolean => t.x >= b.x0 - 1 && t.x <= b.x1 + 1 && t.y >= b.y0 - 1 && t.y <= b.y1 + 1;
  const outside = flood({ x: b.x0 - 1, y: b.y0 - 1 }, (t) => box(t) && !tiles.has(tileKey(t)));
  const holes: Tile[] = [];
  for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) if (!tiles.has(`${x},${y}`) && !outside.has(`${x},${y}`)) holes.push({ x, y });
  return holes;
}

export interface Edge {
  readonly tile: Tile;
  readonly side: Side;
}

/** Every tile side on the shape's boundary, in reading order of the tiles. */
export function outerEdges(tiles: TileSet): Edge[] {
  return sortedTiles(tiles).flatMap((tile) => SIDES.filter((side) => !tiles.has(tileKey(neighbour(tile, side)))).map((side) => ({ tile, side })));
}

export const isOuterEdge = (tiles: TileSet, e: Edge): boolean => tiles.has(tileKey(e.tile)) && !tiles.has(tileKey(neighbour(e.tile, e.side)));

/**
 * The tiles inside an orthogonal polygon whose corners are grid points (tile corners), in either
 * winding, as rects; null when an edge is diagonal or there are fewer than 4 corners.
 */
export function polygonToRects(points: readonly Tile[]): Rect[] | null {
  if (points.length < 4) return null;
  const edges = points.map((p, i) => [p, points[(i + 1) % points.length]!] as const);
  if (edges.some(([a, b]) => a.x !== b.x && a.y !== b.y)) return null;
  const verticals = edges.filter(([a, b]) => a.x === b.x && a.y !== b.y);
  const inside = (cx: number, cy: number): boolean =>
    verticals.filter(([a, b]) => a.x > cx && cy > Math.min(a.y, b.y) && cy < Math.max(a.y, b.y)).length % 2 === 1;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const tiles = new Set<string>();
  for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
    for (let x = Math.min(...xs); x < Math.max(...xs); x++) if (inside(x + 0.5, y + 0.5)) tiles.add(`${x},${y}`);
  }
  return tiles.size === 0 ? null : rectsOf(tiles);
}
