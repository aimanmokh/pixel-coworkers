import { editCommand, type Command } from '../layout-doc/history';
import { setOrientation } from '../layout-doc/turn';
import { DOC_LIMITS, type LayoutDoc, type RoomDoc, type Rotation, type Side, type WallDoc, type WindowDoc } from '../layout-doc/types';
import { streetEdge } from '../layout-doc/world';
import type { Rect } from '../office';
import type { Tile } from '../path';
import { pieceRect } from '../pieces';
import { rehomeWallHung } from './building-rehome';
import { roomAt } from './ops';
import {
  boundsOfTiles, holesOf, intersect, isConnected, isOuterEdge, keyTile, polygonToRects, rectsOf, rectTileList, runsOf, spanOf,
  subtractRect, tileKey, tilesOf, unionRect, type TileSet,
} from './polygon';

/**
 * The building's own operations (docs/EDITOR.md, builder 2): footprint, orientation, entrance.
 * Every op is pure: it returns the next document, or why it refused. `opCommand` wraps one as an
 * undoable Command (a refused op leaves the document as it was, so it is no undo step).
 */

export type OpResult =
  | { readonly ok: true; readonly doc: LayoutDoc; readonly notes: readonly string[] }
  | { readonly ok: false; readonly reason: string };

export const done = (doc: LayoutDoc, notes: readonly string[] = []): OpResult => ({ ok: true, doc, notes });
export const refuse = (reason: string): OpResult => ({ ok: false, reason });

export function opCommand(label: string, op: (doc: LayoutDoc) => OpResult, mergeKey?: string): Command<LayoutDoc> {
  return editCommand(label, (doc) => {
    const r = op(doc);
    return r.ok ? r.doc : doc;
  }, mergeKey);
}

/** Why this tile set cannot be a building, or null. */
export function shapeProblem(tiles: TileSet): string | null {
  if (tiles.size === 0) return 'The building needs at least one tile.';
  if (!isConnected(tiles)) return 'The building must stay in one piece: every part has to touch another along a side.';
  if (holesOf(tiles).length > 0) return 'The building cannot have a courtyard (a hole) yet.';
  const span = spanOf(tiles);
  if (span.w > DOC_LIMITS.span || span.h > DOC_LIMITS.span) return `The building can be at most ${DOC_LIMITS.span} tiles on a side.`;
  if (rectsOf(tiles).length > DOC_LIMITS.footprintRects) return 'That outline has too many corners; simplify it.';
  return null;
}

// ---------------------------------------------------------------------------------------------
// Moving the whole plan (when the building grows past the plan's top or left)

const moveRect = (r: Rect, dx: number, dy: number): Rect => ({ ...r, x: r.x + dx, y: r.y + dy });
const moveTile = <T extends Tile>(t: T, dx: number, dy: number): T => ({ ...t, x: t.x + dx, y: t.y + dy });

export function translateDoc(doc: LayoutDoc, dx: number, dy: number): LayoutDoc {
  if (dx === 0 && dy === 0) return doc;
  return {
    ...doc,
    footprint: doc.footprint.map((r) => moveRect(r, dx, dy)),
    rooms: doc.rooms.map((r) => ({ ...r, rects: r.rects.map((q) => moveRect(q, dx, dy)) })),
    walls: doc.walls.map((w) => moveTile(w, dx, dy)),
    doorways: doc.doorways.map((t) => moveTile(t, dx, dy)),
    windows: doc.windows.map((w) => moveTile(w, dx, dy)),
    entrance: moveTile(doc.entrance, dx, dy),
    ...(doc.gates ? { gates: doc.gates.map((s) => moveTile(s, dx, dy)) } : {}),
    ...(doc.standing ? { standing: doc.standing.map((s) => moveTile(s, dx, dy)) } : {}),
    ...(doc.walkways ? { walkways: doc.walkways.map((r) => moveRect(r, dx, dy)) } : {}),
    furniture: doc.furniture.map((p) => moveTile(p, dx, dy)),
  };
}

/** Keep the plan inside 1..98 (slots may sit a tile outside the footprint; coordinates stop at 99). */
function normalise(doc: LayoutDoc): LayoutDoc {
  const b = boundsOfTiles(tilesOf(doc.footprint));
  const fit = (lo: number, hi: number): number => (lo < 1 || hi > DOC_LIMITS.coord - 1 ? 1 - lo : 0);
  return translateDoc(doc, fit(b.x0, b.x1), fit(b.y0, b.y1));
}

// ---------------------------------------------------------------------------------------------
// Fitting the rest of the building to a new footprint

function clipRooms(rooms: readonly RoomDoc[], inside: TileSet): { rooms: RoomDoc[]; gone: string[]; tooMany: string | null } {
  const kept: RoomDoc[] = [];
  const gone: string[] = [];
  let tooMany: string | null = null;
  for (const r of rooms) {
    const tiles = intersect(tilesOf(r.rects), inside);
    if (tiles.size === 0) gone.push(r.name);
    else if (tiles.size === tilesOf(r.rects).size) kept.push(r);
    else {
      const rects = rectsOf(tiles);
      if (rects.length > DOC_LIMITS.roomRects) tooMany = r.name;
      kept.push({ ...r, rects });
    }
  }
  return { rooms: kept, gone, tooMany };
}

export const wallTiles = (w: WallDoc): Tile[] => rectTileList(w.axis === 'x' ? { x: w.x, y: w.y, w: w.len, h: 1 } : { x: w.x, y: w.y, w: 1, h: w.len });

/** Wall runs cut to the tiles `keep` accepts; untouched runs stay the same objects. */
export function clipWalls(walls: readonly WallDoc[], keep: (t: Tile) => boolean): WallDoc[] {
  return walls.flatMap((w) => {
    const tiles = wallTiles(w);
    const left = tiles.filter(keep);
    if (left.length === tiles.length) return [w];
    return runsOf(left, w.axis).map((r) => ({ ...r, axis: w.axis, kind: w.kind }));
  });
}

export const windowTiles = (w: WindowDoc): Tile[] =>
  Array.from({ length: w.len }, (_, i) => (w.side === 'north' || w.side === 'south' ? { x: w.x + i, y: w.y } : { x: w.x, y: w.y + i }));
export const windowAxis = (side: Side): 'x' | 'y' => (side === 'north' || side === 'south' ? 'x' : 'y');

export function clipWindows(windows: readonly WindowDoc[], keep: (t: Tile, side: Side) => boolean): WindowDoc[] {
  return windows.flatMap((w) => {
    const tiles = windowTiles(w);
    const left = tiles.filter((t) => keep(t, w.side));
    if (left.length === tiles.length) return [w];
    return runsOf(left, windowAxis(w.side)).map((r) => ({ ...r, side: w.side }));
  });
}

const sameTiles = (a: TileSet, b: TileSet): boolean => a.size === b.size && [...a].every((k) => b.has(k));

/** The footprint becomes exactly these tiles; rooms, walls, doorways, windows and the entrance follow. */
export function setFootprint(doc: LayoutDoc, tiles: TileSet): OpResult {
  if (sameTiles(tiles, tilesOf(doc.footprint))) return done(doc);
  const problem = shapeProblem(tiles);
  if (problem) return refuse(problem);
  const clipped = clipRooms(doc.rooms, tiles);
  if (clipped.tooMany) return refuse(`That would cut ${clipped.tooMany} into too many pieces.`);
  const inside = (t: Tile): boolean => tiles.has(tileKey(t));
  const walls = clipWalls(doc.walls, inside);
  const wallSet = new Set(walls.flatMap(wallTiles).map(tileKey));
  const next: LayoutDoc = {
    ...doc,
    footprint: rectsOf(tiles),
    rooms: clipped.rooms,
    walls,
    doorways: doc.doorways.filter((t) => wallSet.has(tileKey(t))),
    windows: clipWindows(doc.windows, (tile, side) => isOuterEdge(tiles, { tile, side })),
  };
  const placed = onStreetEdge(next, next.entrance) ? next : { ...next, entrance: pickEntrance(next, doc.entrance) };
  return done(normalise(placed), clipped.gone.map((n) => `${n} was outside the building and is gone.`));
}

export const addFootprintRect = (doc: LayoutDoc, r: Rect): OpResult => setFootprint(doc, unionRect(tilesOf(doc.footprint), r));
export const removeFootprintRect = (doc: LayoutDoc, r: Rect): OpResult => setFootprint(doc, subtractRect(tilesOf(doc.footprint), r));

export function setFootprintPolygon(doc: LayoutDoc, corners: readonly Tile[]): OpResult {
  const rects = polygonToRects(corners);
  return rects ? setFootprint(doc, tilesOf(rects)) : refuse('An outline needs at least four corners joined by straight, square edges.');
}

/**
 * Push one side of the building out (delta > 0) or pull it in (delta < 0) by whole tiles: the
 * tiles on that extreme line grow a strip outwards, or the outermost lines are removed.
 */
export function resizeSide(doc: LayoutDoc, side: Side, delta: number): OpResult {
  if (delta === 0) return done(doc);
  const tiles = tilesOf(doc.footprint);
  const b = boundsOfTiles(tiles);
  const horizontal = side === 'east' || side === 'west';
  const edge = side === 'north' ? b.y0 : side === 'south' ? b.y1 : side === 'west' ? b.x0 : b.x1;
  const out = side === 'north' || side === 'west' ? -1 : 1;
  const line = [...tiles].map(keyTile).filter((t) => (horizontal ? t.x : t.y) === edge);
  if (delta > 0) {
    const grown = line.flatMap((t) => Array.from({ length: delta }, (_, i) => (horizontal ? { x: t.x + out * (i + 1), y: t.y } : { x: t.x, y: t.y + out * (i + 1) })));
    return setFootprint(doc, new Set([...tiles, ...grown.map(tileKey)]));
  }
  const keep = (t: Tile): boolean => out * ((horizontal ? t.x : t.y) - edge) <= delta;
  return setFootprint(doc, new Set([...tiles].filter((k) => keep(keyTile(k)))));
}

// ---------------------------------------------------------------------------------------------
// The entrance

const onStreetEdge = (doc: LayoutDoc, t: Tile): boolean => streetEdge(doc).some((e) => e.x === t.x && e.y === t.y);

/** The room a tile is painted as (first match wins; ops.roomAt gives its id). */
export function roomDocAt(doc: LayoutDoc, t: Tile): RoomDoc | null {
  const id = roomAt(doc, t);
  return id === null ? null : doc.rooms.find((r) => r.id === id) ?? null;
}

function blockedTiles(doc: LayoutDoc): Set<string> {
  return new Set([...doc.furniture.flatMap((p) => rectTileList(pieceRect(p))), ...doc.walls.flatMap(wallTiles)].map(tileKey));
}

/**
 * Where the entrance should go on the street edge: a free tile in a lobby if there is one, else a
 * free tile in any room, else any free tile, else any; the one nearest `near`, or nearest the middle of the street side.
 */
export function pickEntrance(doc: LayoutDoc, near?: Tile): Tile {
  const edge = streetEdge(doc);
  const blocked = blockedTiles(doc);
  const free = edge.filter((t) => !blocked.has(tileKey(t)));
  const lobby = free.filter((t) => roomDocAt(doc, t)?.type === 'lobby');
  const roomed = free.filter((t) => roomAt(doc, t) !== null);
  const pool = [lobby, roomed, free, edge].find((p) => p.length > 0)!;
  const target = near ?? edge[Math.floor((edge.length - 1) / 2)]!;
  const d = (t: Tile): number => Math.abs(t.x - target.x) + Math.abs(t.y - target.y);
  return pool.reduce((best, t) => (d(t) < d(best) ? t : best));
}

export function setEntrance(doc: LayoutDoc, t: Tile): OpResult {
  if (!onStreetEdge(doc, t)) return refuse('The entrance goes on the wall that faces the street.');
  if (doc.entrance.x === t.x && doc.entrance.y === t.y) return done(doc);
  return done({ ...doc, entrance: { x: t.x, y: t.y } });
}

// ---------------------------------------------------------------------------------------------
// Turning the building on its site

/**
 * Turn the building to an orientation in one step: the entrance moves to the new street side and
 * wall-hung pieces (the planning wall) are re-homed onto a tall wall, or a note says why not.
 */
export function rotateBuilding(doc: LayoutDoc, orientation: Rotation): OpResult {
  if (doc.orientation === orientation) return done(doc);
  const turned = setOrientation(doc, orientation);
  const entered = onStreetEdge(turned, turned.entrance) ? turned : { ...turned, entrance: pickEntrance(turned) };
  const homed = rehomeWallHung(entered);
  return done(homed.doc, homed.notes);
}
