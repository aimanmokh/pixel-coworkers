import { idFrom } from '../layout-doc/migrate';
import { DOC_LIMITS, ROOM_TYPES, type DocId, type LayoutDoc, type RoomDoc, type RoomType } from '../layout-doc/types';
import type { Rect } from '../office';
import type { Tile } from '../path';
import { FLOOR_FINISHES } from '../plan-derive';
import { done, refuse, wallTiles, type OpResult } from './building-ops';
import { doorIntoArea, throughNote } from './building-doors';
import { addDoor, addWallTiles, removeWallTiles, runsForTiles } from './building-walls';
import { floorPatchHost } from '../room-types';
import { setRoomFloor } from './ops';
import { intersect, isConnected, keyTile, neighbour, rectsOf, tileKey, tilesOf, type TileSet } from './polygon';

/**
 * Rooms and floors (docs/EDITOR.md, builder 2). Rooms drawn or resized here never overlap: a room
 * takes its area from the rooms under it. Room ids are stable; names are unique.
 */

export const ROOM_LABELS: Readonly<Record<RoomType, string>> = {
  work: 'Work room', boss: 'Boss office', meeting: 'Meeting room', library: 'Library', archive: 'Archive', canteen: 'Canteen',
  studio: 'Studio', lobby: 'Lobby', mail: 'Mail room', lounge: 'Lounge', server: 'Server room', corridor: 'Corridor',
  terrace: 'Terrace', other: 'Room',
};

export const DEFAULT_FLOOR: Readonly<Record<RoomType, string>> = {
  work: 'iso-floor-carpet-sage', boss: 'iso-floor-oak', meeting: 'iso-floor-carpet-warm', library: 'iso-floor-carpet-forest',
  archive: 'iso-floor-carpet-warm', canteen: 'iso-floor-terrazzo', studio: 'iso-floor-oak', lobby: 'iso-floor-terrazzo',
  mail: 'iso-floor-vinyl', lounge: 'iso-floor-carpet-warm', server: 'iso-floor-vinyl', corridor: 'iso-floor-oak',
  terrace: 'iso-floor-deck', other: 'iso-floor-oak',
};

const NAME_OK = (v: string): boolean => v.trim().length > 0 && v.length <= DOC_LIMITS.nameChars && !/[<>\u0000-\u001f]/.test(v);

/** `base`, or `base 2`, `base 3`... whichever is free (names compare without case). */
export function uniqueName(doc: LayoutDoc, base: string, except?: DocId): string {
  const taken = new Set(doc.rooms.filter((r) => r.id !== except).map((r) => r.name.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base} ${i}`.toLowerCase())) return `${base} ${i}`;
}

const takenIds = (doc: LayoutDoc): Set<string> => new Set([...doc.rooms.map((r) => r.id), ...doc.furniture.map((p) => p.id)]);
const findRoom = (doc: LayoutDoc, id: DocId): RoomDoc | undefined => doc.rooms.find((r) => r.id === id);

/** Every room minus these tiles; emptied rooms go. Null when one would be cut into too many rects. */
function carveFromOthers(rooms: readonly RoomDoc[], cut: TileSet, keep?: DocId): RoomDoc[] | null {
  const out: RoomDoc[] = [];
  for (const r of rooms) {
    const tiles = tilesOf(r.rects);
    const left = r.id === keep ? tiles : new Set([...tiles].filter((k) => !cut.has(k)));
    if (left.size === tiles.size) out.push(r);
    else if (left.size > 0) {
      const rects = rectsOf(left);
      if (rects.length > DOC_LIMITS.roomRects) return null;
      out.push({ ...r, rects });
    }
  }
  return out;
}

/** The ring of tiles round a set (corners included), not in it. */
function ringOf(tiles: TileSet): Tile[] {
  const ring = new Set<string>();
  for (const k of tiles) {
    const t = keyTile(k);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) ring.add(tileKey({ x: t.x + dx, y: t.y + dy }));
  }
  return [...ring].filter((k) => !tiles.has(k)).map(keyTile);
}

export interface NewRoom {
  readonly type: RoomType;
  readonly name?: string;
  readonly floor?: string;
  /** Wall the room in where it meets the rest of the building (default true). */
  readonly walls?: boolean;
}

/** Draw a room over `rect` (clipped to the building); it takes the area from rooms under it. */
export function addRoom(doc: LayoutDoc, rect: Rect, props: NewRoom): OpResult {
  if (doc.rooms.length >= DOC_LIMITS.rooms) return refuse(`An office can have at most ${DOC_LIMITS.rooms} rooms.`);
  const area = intersect(tilesOf([rect]), tilesOf(doc.footprint));
  if (area.size === 0) return refuse('Draw the room inside the building.');
  const name = uniqueName(doc, props.name?.trim() || ROOM_LABELS[props.type]);
  if (!NAME_OK(name)) return refuse('Room names are 1 to 64 characters, without < or >.');
  const room: RoomDoc = { id: idFrom(name, takenIds(doc)), name, type: props.type, rects: rectsOf(area), floor: props.floor ?? DEFAULT_FLOOR[props.type] };
  const walled = props.walls === false ? doc : addWallTiles(doc, ringOf(area), 'wall');
  const fresh = walled.walls.slice(doc.walls.length).flatMap(wallTiles);
  const rooms = carveFromOthers(walled.rooms, new Set([...area, ...fresh.map(tileKey)]));
  if (!rooms) return refuse('That would cut another room into too many pieces.');
  const opened = doorIntoArea({ ...walled, rooms: [...rooms, room] }, area, fresh);
  const note = throughNote(opened, solidOf(opened, fresh), 'Its walls run');
  return done(opened, note ? [note] : []);
}

/** These wall tiles without the doorways cut into them. */
function solidOf(doc: LayoutDoc, tiles: readonly Tile[]): Tile[] {
  const doors = new Set(doc.doorways.map(tileKey));
  return tiles.filter((t) => !doors.has(tileKey(t)));
}

/** Give a room exactly this area (clipped to the building), taking it from other rooms. */
export function resizeRoom(doc: LayoutDoc, id: DocId, rect: Rect): OpResult {
  if (!findRoom(doc, id)) return refuse('There is no such room.');
  const area = intersect(tilesOf([rect]), tilesOf(doc.footprint));
  if (area.size === 0) return refuse('A room needs at least one tile inside the building.');
  const rooms = carveFromOthers(doc.rooms, area, id);
  if (!rooms) return refuse('That would cut another room into too many pieces.');
  return done({ ...doc, rooms: rooms.map((r) => (r.id === id ? { ...r, rects: rectsOf(area) } : r)) });
}

export function deleteRoom(doc: LayoutDoc, id: DocId): OpResult {
  if (!findRoom(doc, id)) return refuse('There is no such room.');
  return done({ ...doc, rooms: doc.rooms.filter((r) => r.id !== id) });
}

export interface RoomProps {
  readonly name?: string;
  readonly type?: RoomType;
  readonly floor?: string;
  readonly outdoor?: boolean;
}

export function setRoomProps(doc: LayoutDoc, id: DocId, props: RoomProps): OpResult {
  const room = findRoom(doc, id);
  if (!room) return refuse('There is no such room.');
  const name = props.name?.trim() ?? room.name;
  if (!NAME_OK(name)) return refuse('Room names are 1 to 64 characters, without < or >.');
  if (uniqueName(doc, name, id) !== name) return refuse(`There is already a room called ${name}.`);
  if (props.type !== undefined && !ROOM_TYPES.includes(props.type)) return refuse('Unknown room type.');
  if (props.floor !== undefined && !Object.hasOwn(FLOOR_FINISHES, props.floor)) return refuse('Unknown floor finish.');
  const { colour: _c, outdoor: _o, ...base } = room;
  const repainted = props.floor !== undefined && props.floor !== room.floor;
  const outdoor = props.outdoor ?? room.outdoor;
  const next: RoomDoc = {
    ...base, name, type: props.type ?? room.type, floor: props.floor ?? room.floor,
    ...(outdoor ? { outdoor: true } : {}), ...(!repainted && room.colour !== undefined ? { colour: room.colour } : {}),
  };
  return done({ ...doc, rooms: doc.rooms.map((r) => (r.id === id ? next : r)) });
}

/** Wall tiles with both neighbours across them (N and S, or E and W) inside `area`. */
function wallsBetween(doc: LayoutDoc, area: TileSet): Tile[] {
  const across = (t: Tile, a: 'north' | 'west', b: 'south' | 'east'): boolean => area.has(tileKey(neighbour(t, a))) && area.has(tileKey(neighbour(t, b)));
  return doc.walls.flatMap(wallTiles).filter((t) => across(t, 'north', 'south') || across(t, 'west', 'east'));
}

/** Merge rooms into the first: their areas and the walls between them become one room. */
export function mergeRooms(doc: LayoutDoc, ids: readonly DocId[]): OpResult {
  const rooms = ids.map((id) => findRoom(doc, id));
  if (rooms.length < 2 || rooms.some((r) => !r)) return refuse('Pick two or more rooms to merge.');
  const union = new Set(rooms.flatMap((r) => [...tilesOf(r!.rects)]));
  const between = wallsBetween(doc, union);
  const area = new Set([...union, ...between.map(tileKey)]);
  if (!isConnected(area)) return refuse('Only rooms that touch (or share a wall) can be merged.');
  const rects = rectsOf(area);
  if (rects.length > DOC_LIMITS.roomRects) return refuse('The merged room would have too many corners.');
  const opened = removeWallTiles(doc, between);
  const [first, ...rest] = ids;
  const kept = opened.rooms.filter((r) => !rest.includes(r.id)).map((r) => (r.id === first ? { ...r, rects } : r));
  return done({ ...opened, rooms: kept });
}

/**
 * Split a room along a line: axis 'y' is the column x = at, axis 'x' the row y = at. The far side
 * becomes a new room of the same type. With `wall` (default) the line becomes a wall with a
 * two-tile door in its middle; without, the line goes to the new room.
 */
export function splitRoom(doc: LayoutDoc, id: DocId, axis: 'x' | 'y', at: number, wall = true): OpResult {
  const room = findRoom(doc, id);
  if (!room) return refuse('There is no such room.');
  const tiles = [...tilesOf(room.rects)].map(keyTile);
  const c = (t: Tile): number => (axis === 'y' ? t.x : t.y);
  const keep = tiles.filter((t) => c(t) < at);
  const far = tiles.filter((t) => c(t) > at || (!wall && c(t) === at));
  const line = tiles.filter((t) => c(t) === at);
  if (keep.length === 0 || far.length === 0) return refuse('Split a room through its middle, so both parts keep some floor.');
  const name = uniqueName(doc, room.name.replace(/ \d+$/, ''));
  const added: RoomDoc = { ...room, id: idFrom(name, takenIds(doc)), name, rects: rectsOf(new Set(far.map(tileKey))) };
  const rooms = doc.rooms.flatMap((r) => (r.id === id ? [{ ...r, rects: rectsOf(new Set(keep.map(tileKey))) }] : [r]));
  const split: LayoutDoc = { ...doc, rooms: [...rooms, added] };
  return done(wall ? wallWithDoor(split, line) : split);
}

/** A wall on these tiles with a door in the middle of its longest run. */
function wallWithDoor(doc: LayoutDoc, line: readonly Tile[]): LayoutDoc {
  const walled = addWallTiles(doc, line, 'wall');
  const runs = runsForTiles(line, 'wall').sort((a, b) => b.len - a.len);
  const run = runs[0];
  if (!run || walled === doc) return walled;
  const mid = Math.floor((run.len - 1) / 2);
  const t = run.axis === 'x' ? { x: run.x + mid, y: run.y } : { x: run.x, y: run.y + mid };
  const door = addDoor(walled, t, run.len > 2 ? 2 : 1, run.axis === 'x' ? { x: t.x + 1, y: t.y } : { x: t.x, y: t.y + 1 });
  return door.ok ? door.doc : walled;
}

/**
 * Paint every room `rect` covers: a room wholly inside it is repainted (and loses its patches);
 * where it covers part of a room, that part goes into a floor patch of the room (same type, named
 * "<Room> floor"), listed just before it so it paints first. A patch is never patched itself: the
 * room's patch with this floor grows, or a new one goes in front of the room's older patches.
 */
export function paintArea(doc: LayoutDoc, rect: Rect, floor: string): OpResult {
  if (!Object.hasOwn(FLOOR_FINISHES, floor)) return refuse('Unknown floor finish.');
  const area = tilesOf([rect]);
  let next = doc;
  for (const { id } of doc.rooms.filter((r) => !isPatch(doc, r))) {
    const room = findRoom(next, id)!;
    const hit = intersect(tilesOf(room.rects), area);
    if (hit.size > 0) next = paintRoom(next, room, hit, floor);
  }
  return next === doc ? refuse('There is no room there to paint.') : done(next);
}

const isPatch = (doc: LayoutDoc, r: RoomDoc): boolean => hostOf(doc, r) !== undefined;
const hostOf = (doc: LayoutDoc, r: RoomDoc): RoomDoc | undefined => {
  const name = floorPatchHost(r.name);
  return name === null ? undefined : doc.rooms.find((h) => h.name === name && h.type === r.type && h.id !== r.id);
};
const patchesOf = (doc: LayoutDoc, host: RoomDoc): RoomDoc[] => doc.rooms.filter((r) => hostOf(doc, r)?.id === host.id);

function paintRoom(doc: LayoutDoc, host: RoomDoc, hit: TileSet, floor: string): LayoutDoc {
  const patches = patchesOf(doc, host);
  if (hit.size === tilesOf(host.rects).size) return withHost(setRoomFloor(doc, host.id, floor), host.id, [], patches);
  const same = patches.find((r) => r.floor === floor);
  const tiles = same ? new Set([...tilesOf(same.rects), ...hit]) : hit;
  const rects = rectsOf(tiles);
  if (rects.length > DOC_LIMITS.roomRects || (!same && doc.rooms.length >= DOC_LIMITS.rooms)) return doc;
  const patch = same ? { ...same, rects } : newPatch(doc, host, rects, floor);
  const older = patches.filter((r) => r !== same).flatMap((r) => trimmed(r, tiles));
  return withHost(doc, host.id, [patch, ...older], patches);
}

function newPatch(doc: LayoutDoc, host: RoomDoc, rects: Rect[], floor: string): RoomDoc {
  const name = uniqueName(doc, `${host.name} floor`);
  return { id: idFrom(name, takenIds(doc)), name, type: host.type, rects, floor, ...(host.outdoor ? { outdoor: true } : {}) };
}

/** A patch without the tiles a newer one now paints: gone when nothing is left, kept whole when cutting would need too many rects. */
function trimmed(patch: RoomDoc, covered: TileSet): RoomDoc[] {
  const left = new Set([...tilesOf(patch.rects)].filter((k) => !covered.has(k)));
  if (left.size === 0) return [];
  const rects = rectsOf(left);
  return [rects.length > DOC_LIMITS.roomRects ? patch : { ...patch, rects }];
}

/** The room list with the host's old patches swapped for these, all just before the host, newest first. */
function withHost(doc: LayoutDoc, hostId: DocId, patches: readonly RoomDoc[], old: readonly RoomDoc[]): LayoutDoc {
  const gone = new Set([hostId, ...old.map((r) => r.id)]);
  const at = doc.rooms.findIndex((r) => gone.has(r.id));
  const host = findRoom(doc, hostId)!;
  const rest = doc.rooms.filter((r) => !gone.has(r.id));
  return { ...doc, rooms: [...rest.slice(0, at), ...patches, host, ...rest.slice(at)] };
}
