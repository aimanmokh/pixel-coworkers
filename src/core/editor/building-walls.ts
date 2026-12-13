import type { LayoutDoc, Side, WallDoc } from '../layout-doc/types';
import type { WallKind } from '../office';
import type { Tile } from '../path';
import { clipWalls, clipWindows, done, refuse, wallTiles, windowAxis, windowTiles, type OpResult } from './building-ops';
import { throughNote } from './building-doors';
import { isOuterEdge, runsOf, tileKey, tilesOf } from './polygon';

/**
 * Interior walls, doorways and outer windows (docs/EDITOR.md, builder 2). Walls are runs of whole
 * tiles inside the footprint; a doorway is a wall tile cut open; a window is a run of outer tile
 * edges. Existing runs are only ever cut, never re-split, so untouched walls stay as they were.
 */

const sameTile = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;

/** The straight line of tiles from `from` toward `to`, along whichever axis it moves further on. */
export function lineTiles(from: Tile, to: Tile): { tiles: Tile[]; axis: 'x' | 'y' } {
  const axis = Math.abs(to.x - from.x) >= Math.abs(to.y - from.y) ? 'x' : 'y';
  const [a, b] = axis === 'x' ? [from.x, to.x] : [from.y, to.y];
  const lo = Math.min(a, b);
  const tiles = Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => (axis === 'x' ? { x: lo + i, y: from.y } : { x: from.x, y: lo + i }));
  return { tiles, axis };
}

export const wallSet = (doc: LayoutDoc): Set<string> => new Set(doc.walls.flatMap(wallTiles).map(tileKey));

/** Wall runs covering these tiles: rows of two or more first, what is left as columns. */
export function runsForTiles(tiles: readonly Tile[], kind: WallKind): WallDoc[] {
  const rows = runsOf(tiles, 'x').filter((r) => r.len > 1);
  const inRow = new Set(rows.flatMap((r) => Array.from({ length: r.len }, (_, i) => `${r.x + i},${r.y}`)));
  const cols = runsOf(tiles.filter((t) => !inRow.has(tileKey(t))), 'y');
  return [...rows.map((r) => ({ ...r, axis: 'x' as const, kind })), ...cols.map((r) => ({ ...r, axis: 'y' as const, kind }))];
}

/** Add walls on these tiles where the building has room for them (not outside, not on walls or the entrance). */
export function addWallTiles(doc: LayoutDoc, tiles: readonly Tile[], kind: WallKind): LayoutDoc {
  const inside = tilesOf(doc.footprint);
  const walled = wallSet(doc);
  const fresh = tiles.filter((t) => inside.has(tileKey(t)) && !walled.has(tileKey(t)) && !sameTile(t, doc.entrance));
  return fresh.length === 0 ? doc : { ...doc, walls: [...doc.walls, ...runsForTiles(fresh, kind)] };
}

export function addWall(doc: LayoutDoc, from: Tile, to: Tile, kind: WallKind): OpResult {
  const { tiles, axis } = lineTiles(from, to);
  const inside = tilesOf(doc.footprint);
  const walled = wallSet(doc);
  const fresh = tiles.filter((t) => inside.has(tileKey(t)) && !walled.has(tileKey(t)) && !sameTile(t, doc.entrance));
  if (fresh.length === 0) return refuse('A wall is already there, or that is off the floor.');
  const runs = runsOf(fresh, axis).map((r) => ({ ...r, axis, kind }));
  const next = { ...doc, walls: [...doc.walls, ...runs] };
  const note = throughNote(next, fresh, 'The wall runs');
  return done(next, note ? [note] : []);
}

/** Remove the wall (and any doorway) on these tiles. */
export function removeWallTiles(doc: LayoutDoc, tiles: readonly Tile[]): LayoutDoc {
  const cut = new Set(tiles.map(tileKey));
  const walls = clipWalls(doc.walls, (t) => !cut.has(tileKey(t)));
  if (walls.length === doc.walls.length && walls.every((w, i) => w === doc.walls[i])) return doc;
  return { ...doc, walls, doorways: doc.doorways.filter((d) => !cut.has(tileKey(d))) };
}

export function eraseWall(doc: LayoutDoc, from: Tile, to: Tile): OpResult {
  const next = removeWallTiles(doc, lineTiles(from, to).tiles);
  return next === doc ? refuse('There is no wall there to erase.') : done(next);
}

/** The axis of the wall run through this tile, or null when it is not a wall tile. */
function wallAxisAt(doc: LayoutDoc, t: Tile): 'x' | 'y' | null {
  return doc.walls.find((w) => wallTiles(w).some((q) => sameTile(q, t)))?.axis ?? null;
}

/**
 * Cut a door into a wall: `width` 1 or 2 tiles. A two-tile door takes the wall tile beside this one
 * on the side `at` (the pointer, fractional) is nearer, or the other side when that one is not wall.
 */
export function addDoor(doc: LayoutDoc, t: Tile, width: 1 | 2, at?: Tile): OpResult {
  const axis = wallAxisAt(doc, t);
  if (!axis) return refuse('A door goes in a wall: click on one.');
  const doors = new Set(doc.doorways.map(tileKey));
  const walls = wallSet(doc);
  const step = (d: number): Tile => (axis === 'x' ? { x: t.x + d, y: t.y } : { x: t.x, y: t.y + d });
  const lean = at ? ((axis === 'x' ? at.x : at.y) < (axis === 'x' ? t.x : t.y) + 0.5 ? -1 : 1) : 1;
  const usable = (q: Tile): boolean => walls.has(tileKey(q)) && !doors.has(tileKey(q));
  const partner = [step(lean), step(-lean)].find(usable);
  const cut = [t, ...(width === 2 && partner ? [partner] : [])].filter((q) => !doors.has(tileKey(q)));
  if (cut.length === 0) return refuse('There is a door there already.');
  const doorways = [...doc.doorways, ...cut.sort((a, b) => a.x - b.x || a.y - b.y)];
  return done({ ...doc, doorways });
}

/** Remove the door frame at this tile: the doorway and the doorway tiles joined to it along its wall. */
export function removeDoor(doc: LayoutDoc, t: Tile): OpResult {
  const doors = new Set(doc.doorways.map(tileKey));
  if (!doors.has(tileKey(t))) return refuse('There is no door there.');
  const axis = wallAxisAt(doc, t) ?? 'x';
  const frame = new Set([tileKey(t)]);
  for (const d of [-1, 1]) {
    for (let i = 1; ; i++) {
      const q = axis === 'x' ? { x: t.x + d * i, y: t.y } : { x: t.x, y: t.y + d * i };
      if (!doors.has(tileKey(q))) break;
      frame.add(tileKey(q));
    }
  }
  return done({ ...doc, doorways: doc.doorways.filter((d) => !frame.has(tileKey(d))) });
}

/** A window of up to `len` tiles along `side` of the footprint, from tile `t`, stopping where the outer edge stops. */
export function addWindow(doc: LayoutDoc, t: Tile, side: Side, len: number): OpResult {
  const inside = tilesOf(doc.footprint);
  if (!isOuterEdge(inside, { tile: t, side })) return refuse('Windows go in the outside walls.');
  const axis = windowAxis(side);
  const along = Array.from({ length: Math.max(1, len) }, (_, i) => (axis === 'x' ? { x: t.x + i, y: t.y } : { x: t.x, y: t.y + i }));
  const stop = along.findIndex((q) => !isOuterEdge(inside, { tile: q, side }));
  const edge = stop === -1 ? along : along.slice(0, stop);
  const glazed = new Set(doc.windows.filter((w) => w.side === side).flatMap(windowTiles).map(tileKey));
  const fresh = edge.filter((q) => !glazed.has(tileKey(q)));
  if (fresh.length === 0) return refuse('There is a window there already.');
  return done({ ...doc, windows: [...doc.windows, ...runsOf(fresh, axis).map((r) => ({ ...r, side }))] });
}

export function removeWindow(doc: LayoutDoc, t: Tile, side: Side): OpResult {
  const windows = clipWindows(doc.windows, (q, s) => !(s === side && sameTile(q, t)));
  const same = windows.length === doc.windows.length && windows.every((w, i) => w === doc.windows[i]);
  return same ? refuse('There is no window there.') : done({ ...doc, windows });
}
