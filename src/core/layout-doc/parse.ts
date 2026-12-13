import type { Dir, Rect, Slot } from '../office';
import type { Tile } from '../path';
import { isPieceKind, PIECES } from '../pieces';
import { FLOOR_FINISHES } from '../plan-derive';
import {
  DOC_LIMITS, DOC_VERSION, ID_PATTERN, ROOM_TYPES, ROTATIONS, SIDES,
  type LayoutDoc, type PieceDoc, type RoomDoc, type Rotation, type WallDoc, type WindowDoc,
} from './types';

/**
 * The shape of a version 3 document, strictly: unknown keys, kinds, sizes, finishes or out-of-range
 * numbers and the whole document is refused (null). Whether the building and office WORK is
 * validate.ts. Returns fresh objects with only the known keys, so nothing unchecked rides along.
 */

type Obj = Record<string, unknown>;
const isObject = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const onlyKeys = (o: Obj, allowed: readonly string[]): boolean => Object.keys(o).every((k) => allowed.includes(k));
const isCoord = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= DOC_LIMITS.coord;
const isLen = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= DOC_LIMITS.span;
const isName = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= DOC_LIMITS.nameChars && !/[<>\u0000-\u001f]/.test(v);
const isId = (v: unknown): v is string => typeof v === 'string' && ID_PATTERN.test(v);
const isRotation = (v: unknown): v is Rotation => (ROTATIONS as readonly unknown[]).includes(v);
const DIRS: readonly Dir[] = ['up', 'down', 'left', 'right'];
const COLOUR = /^#[0-9a-f]{6}$/i;

/** Every item parsed, or null if any fails or the list is too long. */
function list<T>(v: unknown, max: number, item: (x: unknown) => T | null): T[] | null {
  if (!Array.isArray(v) || v.length > max) return null;
  const out = v.map(item);
  return out.some((x) => x === null) ? null : (out as T[]);
}

function rect(v: unknown): Rect | null {
  if (!isObject(v) || !onlyKeys(v, ['x', 'y', 'w', 'h'])) return null;
  const { x, y, w, h } = v;
  return isCoord(x) && isCoord(y) && isLen(w) && isLen(h) ? { x, y, w, h } : null;
}

function tile(v: unknown): Tile | null {
  if (!isObject(v) || !onlyKeys(v, ['x', 'y'])) return null;
  return isCoord(v.x) && isCoord(v.y) ? { x: v.x, y: v.y } : null;
}

function slot(v: unknown): Slot | null {
  if (!isObject(v) || !onlyKeys(v, ['x', 'y', 'face'])) return null;
  const { x, y, face } = v;
  return isCoord(x) && isCoord(y) && DIRS.includes(face as Dir) ? { x, y, face: face as Dir } : null;
}

function room(v: unknown): RoomDoc | null {
  if (!isObject(v) || !onlyKeys(v, ['id', 'name', 'type', 'rects', 'outdoor', 'floor', 'colour'])) return null;
  const { id, name, type, outdoor, floor, colour } = v;
  const rects = list(v.rects, DOC_LIMITS.roomRects, rect);
  if (!isId(id) || !isName(name) || !ROOM_TYPES.includes(type as RoomDoc['type']) || !rects || rects.length === 0) return null;
  if (outdoor !== undefined && typeof outdoor !== 'boolean') return null;
  if (typeof floor !== 'string' || !Object.hasOwn(FLOOR_FINISHES, floor)) return null;
  if (colour !== undefined && (typeof colour !== 'string' || !COLOUR.test(colour))) return null;
  return { id, name, type: type as RoomDoc['type'], rects, ...(outdoor ? { outdoor } : {}), floor, ...(colour !== undefined ? { colour: colour as string } : {}) };
}

function wall(v: unknown): WallDoc | null {
  if (!isObject(v) || !onlyKeys(v, ['x', 'y', 'len', 'axis', 'kind'])) return null;
  const { x, y, len, axis, kind } = v;
  if (!isCoord(x) || !isCoord(y) || !isLen(len) || (axis !== 'x' && axis !== 'y')) return null;
  return kind === 'wall' || kind === 'glass' || kind === 'frosted' ? { x, y, len, axis, kind } : null;
}

function windowDoc(v: unknown): WindowDoc | null {
  if (!isObject(v) || !onlyKeys(v, ['x', 'y', 'len', 'side'])) return null;
  const { x, y, len, side } = v;
  return isCoord(x) && isCoord(y) && isLen(len) && SIDES.includes(side as WindowDoc['side']) ? { x, y, len, side: side as WindowDoc['side'] } : null;
}

function piece(v: unknown): PieceDoc | null {
  if (!isObject(v) || !onlyKeys(v, ['id', 'kind', 'x', 'y', 'w', 'h', 'rot', 'chairs'])) return null;
  const { id, kind, x, y, w, h, rot, chairs } = v;
  if (!isId(id) || !isPieceKind(kind) || !isCoord(x) || !isCoord(y)) return null;
  const spec = PIECES[kind];
  if ((w === undefined) !== (h === undefined)) return null;
  if (w !== undefined && !spec.sizes.some(([sw, sh]) => sw === w && sh === h)) return null;
  if (rot !== undefined && !isRotation(rot)) return null;
  if (chairs !== undefined && (typeof chairs !== 'boolean' || spec.seats !== 'optional')) return null;
  return {
    id, kind, x, y,
    ...(w !== undefined ? { w: w as number, h: h as number } : {}),
    ...(rot ? { rot } : {}),
    ...(chairs ? { chairs } : {}),
  };
}

const DOC_KEYS = ['version', 'name', 'template', 'orientation', 'footprint', 'rooms', 'walls', 'doorways', 'windows', 'entrance', 'gates', 'standing', 'walkways', 'furniture'];

function optionalList<T>(v: unknown, max: number, item: (x: unknown) => T | null): T[] | null | undefined {
  return v === undefined ? undefined : list(v, max, item);
}

/** A version 3 document's shape, or null. Size is checked first, on the serialised text. */
export function parseDoc(doc: unknown): LayoutDoc | null {
  if (!isObject(doc) || doc.version !== DOC_VERSION || !onlyKeys(doc, DOC_KEYS)) return null;
  if (!isName(doc.name) || !isRotation(doc.orientation)) return null;
  if (doc.template !== undefined && !isId(doc.template)) return null;
  const parts = {
    footprint: list(doc.footprint, DOC_LIMITS.footprintRects, rect),
    rooms: list(doc.rooms, DOC_LIMITS.rooms, room),
    walls: list(doc.walls, DOC_LIMITS.walls, wall),
    doorways: list(doc.doorways, DOC_LIMITS.doorways, tile),
    windows: list(doc.windows, DOC_LIMITS.windows, windowDoc),
    furniture: list(doc.furniture, DOC_LIMITS.furniture, piece),
    entrance: tile(doc.entrance),
  };
  const gates = optionalList(doc.gates, DOC_LIMITS.spots, slot);
  const standing = optionalList(doc.standing, DOC_LIMITS.spots, slot);
  const walkways = optionalList(doc.walkways, DOC_LIMITS.spots, rect);
  if (Object.values(parts).some((p) => p === null) || gates === null || standing === null || walkways === null) return null;
  if (parts.footprint!.length === 0) return null;
  return {
    version: DOC_VERSION,
    name: doc.name,
    ...(doc.template !== undefined ? { template: doc.template as string } : {}),
    orientation: doc.orientation,
    footprint: parts.footprint!,
    rooms: parts.rooms!,
    walls: parts.walls!,
    doorways: parts.doorways!,
    windows: parts.windows!,
    entrance: parts.entrance!,
    ...(gates ? { gates } : {}),
    ...(standing ? { standing } : {}),
    ...(walkways ? { walkways } : {}),
    furniture: parts.furniture!,
  };
}

/** The serialised size, or Infinity when it cannot be serialised. */
export function docChars(doc: unknown): number {
  try {
    return JSON.stringify(doc)?.length ?? 0;
  } catch {
    return Infinity;
  }
}
