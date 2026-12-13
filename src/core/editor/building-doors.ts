import type { LayoutDoc } from '../layout-doc/types';
import type { Rect } from '../office';
import type { Tile } from '../path';
import { pieceRect, PIECES } from '../pieces';
import { addDoor } from './building-walls';
import { wallTiles } from './building-ops';
import { neighbour, rectTileList, STEP, tileKey, tilesOf, type TileSet } from './polygon';

/**
 * What a new wall does to the rest of the building (QA-10, QA-30): a room walled in gets a doorway
 * to where people can already walk, and a wall built through furniture says which pieces it hits.
 */

/** Floor tiles people can walk to from the entrance: inside the building, off walls (doorways are open). */
export function walkableFromEntrance(doc: LayoutDoc): Set<string> {
  const inside = tilesOf(doc.footprint);
  const doors = new Set(doc.doorways.map(tileKey));
  const solid = new Set(doc.walls.flatMap(wallTiles).map(tileKey).filter((k) => !doors.has(k)));
  const open = (t: Tile): boolean => inside.has(tileKey(t)) && !solid.has(tileKey(t));
  if (!open(doc.entrance)) return new Set();
  const seen = new Set([tileKey(doc.entrance)]);
  const queue: Tile[] = [doc.entrance];
  for (let i = 0; i < queue.length; i++) {
    for (const side of Object.keys(STEP) as (keyof typeof STEP)[]) {
      const n = neighbour(queue[i]!, side);
      if (!seen.has(tileKey(n)) && open(n)) {
        seen.add(tileKey(n));
        queue.push(n);
      }
    }
  }
  return seen;
}

const pieceTiles = (doc: LayoutDoc): Set<string> => new Set(doc.furniture.flatMap((p) => rectTileList(pieceRect(p))).map(tileKey));

interface DoorSpot {
  readonly tile: Tile;
  /** The wall's direction here: 'x' when the room is north or south of it. */
  readonly axis: 'x' | 'y';
  readonly blocked: boolean;
}

/** A wall tile with the room on one side and walkable floor on the other. */
function doorSpot(t: Tile, area: TileSet, reached: TileSet, furniture: TileSet): DoorSpot | null {
  const pairs = [['north', 'south', 'x'], ['west', 'east', 'y']] as const;
  for (const [a, b, axis] of pairs) {
    const [na, nb] = [tileKey(neighbour(t, a)), tileKey(neighbour(t, b))];
    const joins = (area.has(na) && reached.has(nb) && !area.has(nb)) || (area.has(nb) && reached.has(na) && !area.has(na));
    if (joins) return { tile: t, axis, blocked: furniture.has(na) || furniture.has(nb) };
  }
  return null;
}

/** The middle of the clear spots (else of all of them), with the spot beside it for a two-tile door when it is one too. */
function bestSpot(spots: readonly DoorSpot[]): { spot: DoorSpot; partner: Tile | null } | null {
  const clear = spots.filter((s) => !s.blocked);
  const pool = clear.length > 0 ? clear : spots;
  if (pool.length === 0) return null;
  const sorted = [...pool].sort((a, b) => a.tile.y - b.tile.y || a.tile.x - b.tile.x);
  const spot = sorted[Math.floor((sorted.length - 1) / 2)]!;
  const along = (d: number): Tile => (spot.axis === 'x' ? { x: spot.tile.x + d, y: spot.tile.y } : { x: spot.tile.x, y: spot.tile.y + d });
  const partner = [along(1), along(-1)].find((q) => pool.some((s) => s.axis === spot.axis && s.tile.x === q.x && s.tile.y === q.y)) ?? null;
  return { spot, partner };
}

/** When walls close `area` in, cut a doorway (two tiles when there is room) in `fresh` walls toward walkable floor. */
export function doorIntoArea(doc: LayoutDoc, area: TileSet, fresh: readonly Tile[]): LayoutDoc {
  const reached = walkableFromEntrance(doc);
  if ([...area].some((k) => reached.has(k))) return doc;
  const furniture = pieceTiles(doc);
  const spots = fresh.map((t) => doorSpot(t, area, reached, furniture)).filter((s): s is DoorSpot => s !== null);
  const best = bestSpot(spots);
  if (!best) return doc;
  const r = addDoor(doc, best.spot.tile, best.partner ? 2 : 1, best.partner ? { x: best.partner.x + 0.5, y: best.partner.y + 0.5 } : undefined);
  return r.ok ? r.doc : doc;
}

/** The pieces standing on the solid walls `after` has and `before` did not (a preview of what new walls cut through). */
export function piecesUnderNewWalls(before: LayoutDoc, after: LayoutDoc): Rect[] {
  const old = new Set(before.walls.flatMap(wallTiles).map(tileKey));
  const doors = new Set(after.doorways.map(tileKey));
  const fresh = new Set(after.walls.flatMap(wallTiles).map(tileKey).filter((k) => !old.has(k) && !doors.has(k)));
  return after.furniture.map(pieceRect).filter((r) => rectTileList(r).some((t) => fresh.has(tileKey(t))));
}

/** "The new walls run through the Sofa and Rug": a note naming the pieces standing on these wall tiles, or null. */
export function throughNote(doc: LayoutDoc, walls: readonly Tile[], what: string): string | null {
  const on = new Set(walls.map(tileKey));
  const hit = doc.furniture.filter((p) => rectTileList(pieceRect(p)).some((t) => on.has(tileKey(t))));
  if (hit.length === 0) return null;
  const names = [...new Set(hit.map((p) => PIECES[p.kind].label))];
  const list = names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ');
  return `${what} through ${hit.length === 1 ? 'a piece' : `${hit.length} pieces`} (${list}): move ${hit.length === 1 ? 'it' : 'them'}, or undo.`;
}
