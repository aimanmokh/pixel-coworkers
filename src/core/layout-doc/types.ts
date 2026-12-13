import type { Dir, Rect, Slot, WallKind } from '../office';
import type { Tile } from '../path';
import type { PieceKind } from '../pieces';

/**
 * The office layout document, version 3 (docs/EDITOR.md): the whole building, not just its
 * furniture. Everything is in the document's own PLAN frame (x right, y down, as drawn in the
 * editor's plan view); `orientation` says how the plan is turned on the site, so which side faces
 * the street. `worldOf` (world.ts) turns a document into the WORLD frame the simulation and the
 * renderer use, where the street is always on +y and the tall walls on -y and -x.
 */

export const DOC_VERSION = 3;

/** A quarter turn, clockwise as seen from above (x right, y down). */
export type Rotation = 0 | 90 | 180 | 270;
export const ROTATIONS: readonly Rotation[] = [0, 90, 180, 270];

/** A side of a tile or of the building, in whatever frame the tile is in. north = -y, east = +x. */
export type Side = 'north' | 'east' | 'south' | 'west';
export const SIDES: readonly Side[] = ['north', 'east', 'south', 'west'];

/**
 * What a room is for. Code that used to look rooms up by name ('Lobby', 'Engineering') asks for
 * a type instead, so renamed or new rooms keep their behaviour.
 */
export type RoomType =
  | 'work' | 'boss' | 'meeting' | 'library' | 'archive' | 'canteen' | 'studio' | 'lobby'
  | 'mail' | 'lounge' | 'server' | 'corridor' | 'terrace' | 'other';
export const ROOM_TYPES: readonly RoomType[] = [
  'work', 'boss', 'meeting', 'library', 'archive', 'canteen', 'studio', 'lobby', 'mail', 'lounge', 'server', 'corridor', 'terrace', 'other',
];

/** Short stable ids for pieces and rooms, so selections and commands survive reordering. */
export type DocId = string;
export const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,23}$/;

export interface RoomDoc {
  readonly id: DocId;
  readonly name: string;
  readonly type: RoomType;
  /** The room's area: the union of these. First match wins where rooms overlap (carve-outs first). */
  readonly rects: readonly Rect[];
  /** Open air: decking and railings instead of outer walls. */
  readonly outdoor?: boolean;
  /** Floor sprite (a FLOOR_FINISHES key). */
  readonly floor: string;
  /** Flat colour fallback; the finish's colour when left out. */
  readonly colour?: string;
}

/** An interior wall run on tiles (same as FloorPlan's WallRun). */
export interface WallDoc {
  readonly x: number;
  readonly y: number;
  readonly len: number;
  readonly axis: 'x' | 'y';
  readonly kind: WallKind;
}

/**
 * A window in an OUTER wall: `len` tiles starting at tile (x, y) on the footprint's edge, on that
 * tile's `side` (north/south windows run along x, east/west along y).
 */
export interface WindowDoc {
  readonly x: number;
  readonly y: number;
  readonly len: number;
  readonly side: Side;
}

/** A placed piece of furniture. `w`/`h` pick one of the kind's sizes (unrotated); `rot` turns it. */
export interface PieceDoc {
  readonly id: DocId;
  readonly kind: PieceKind;
  /** The footprint's top-left tile AFTER rotation. */
  readonly x: number;
  readonly y: number;
  readonly w?: number;
  readonly h?: number;
  /** Clockwise quarter turns of the piece; 0 (or left out) = as defined in PIECES. */
  readonly rot?: Rotation;
  readonly chairs?: boolean;
}

export interface LayoutDoc {
  readonly version: typeof DOC_VERSION;
  /** What the user calls this office (shown in the layout manager). */
  readonly name: string;
  /** The template it was started from, if any (informational). */
  readonly template?: string;
  /** How the plan is turned on the site: the plan side that ends up facing the street (see streetSide). */
  readonly orientation: Rotation;
  /** The building's footprint: the union of these rects (an orthogonal polygon), 4-connected, no holes. */
  readonly footprint: readonly Rect[];
  readonly rooms: readonly RoomDoc[];
  readonly walls: readonly WallDoc[];
  /** Doorway tiles cut out of interior walls. */
  readonly doorways: readonly Tile[];
  readonly windows: readonly WindowDoc[];
  /** Where people arrive from the street: a footprint tile on the street-facing edge. */
  readonly entrance: Tile;
  /** Ways out onto the grounds from open-air rooms (face: the side the gate opens to). */
  readonly gates?: readonly Slot[];
  /** Standing room when every chair is taken. */
  readonly standing?: readonly Slot[];
  /** Main walking lines that furniture and chairs keep clear. */
  readonly walkways?: readonly Rect[];
  readonly furniture: readonly PieceDoc[];
}

export type { Dir, Rect, Slot, Tile };

/** Caps: well inside the server's 256 KB body limit. */
export const DOC_LIMITS = {
  /** Footprint span on either axis, in tiles. */
  span: 64,
  /** Largest coordinate anywhere in the plan frame (slots may sit one tile outside the footprint). */
  coord: 99,
  chars: 128 * 1024,
  nameChars: 64,
  rooms: 48,
  roomRects: 8,
  footprintRects: 32,
  walls: 240,
  doorways: 480,
  windows: 120,
  furniture: 400,
  spots: 120,
} as const;
