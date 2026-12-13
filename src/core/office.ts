import type { UseStation } from './affordances';
import type { StationId } from './director';
import type { WallRun } from './floorplan';
import type { Tile } from './path';
import type { RoomType } from './layout-doc/types';

/**
 * Shared shapes and sizes for the office plan, in 16px tiles. The floor
 * itself is in floors/main.ts; building.ts turns it into the walkable grid.
 */

export const TILE = 16;
/** The plan's frame: interior tiles x 1..COLS-2, y WALL_ROWS..ROWS-2; row 0-1 and column 0 are the back walls. */
export const COLS = 30;
export const ROWS = 48;
export const WALL_ROWS = 2;

export type Dir = 'up' | 'down' | 'left' | 'right';

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface Slot extends Tile {
  readonly face: Dir;
}

export type FurnitureKind =
  | 'shelf'
  | 'cabinet'
  | 'terminal'
  | 'rack'
  | 'desk'
  | 'bossDesk'
  | 'bossChair'
  /** A visitor chair facing the boss desk (part of the desk). */
  | 'guestChair'
  | 'glass'
  | 'archive'
  | 'mail'
  | 'coffee'
  | 'table'
  | 'bench'
  | 'coatrack'
  | 'kiosk'
  | 'printer'
  | 'easel'
  | 'plant'
  | 'sofa'
  | 'fridge'
  | 'cooler'
  | 'dogbed'
  | 'armchair'
  | 'reception'
  | 'pingpong'
  | 'arcade'
  | 'beanbag'
  | 'vending'
  | 'canteenTable'
  | 'roundTable'
  | 'pod'
  | 'terraceTable'
  | 'lounger'
  | 'planter'
  | 'floorLamp'
  | 'bookstack'
  /** A desk whose worker sits on its far (-y) side, facing +y: the back half of a back-to-back pod. */
  | 'deskBack'
  /** A staff chair behind a staffed desk (reception, archive check-out, mail service): part of the desk. */
  | 'staffChair'
  /** A blocking tile of a glass pod's ring (part of the pod, not drawn on its own). */
  | 'podGlass'
  | 'lockers'
  | 'tvStand'
  | 'credenza'
  | 'coolingCabinet'
  | 'sortingCounter'
  /** The mail room's staffed service desk, facing the room; its clerk's chair comes with it. */
  | 'mailDesk'
  | 'parcels'
  | 'recycleBins'
  | 'bookcase'
  | 'sofaBack'
  | 'archiveRow'
  | 'drawingDesk'
  | 'materialShelf'
  | 'logoWall'
  | 'bistroTable'
  | 'studyDesk'
  | 'huddleTable'
  | 'coffeeTable'
  | 'rug'
  /** A flat door mat: walked on, drawn under people. */
  | 'mat'
  | 'umbrellaStand'
  | 'bin'
  /** An open timber pergola over part of a terrace: four slim posts and a slatted roof; people walk and sit under it. */
  | 'pergola'
  /** The planning spot under the back-wall whiteboard: a walk-through marker, the board itself hangs on the wall. */
  | 'whiteboard';

/** Furniture you can walk into: a glass pod is an enclosure, the whiteboard spot is open floor. */
export const WALK_THROUGH: ReadonlySet<FurnitureKind> = new Set(['pod', 'whiteboard', 'rug', 'mat', 'pergola']);
/** Walk-through furniture that other pieces may stand inside (a table in the glass pod). */
export const ENCLOSURES: ReadonlySet<FurnitureKind> = new Set(['pod', 'rug', 'pergola']);

/** Desks that number as work desks (one per main session). */
export const DESK_KINDS: ReadonlySet<FurnitureKind> = new Set(['desk', 'deskBack']);

export interface Furniture {
  readonly kind: FurnitureKind;
  readonly rect: Rect;
  readonly desk?: number;
  /** Clockwise quarter turns of the piece it belongs to (left out when unturned): picks the sprite facing. */
  readonly rot?: 90 | 180 | 270;
}

export interface Desk {
  readonly rect: Rect;
  readonly seat: Slot;
}

export interface Room {
  readonly name: string;
  readonly rect: Rect;
  /** More areas of the same room, for L-shaped or irregular rooms. */
  readonly more?: readonly Rect[];
  /** Open air (a roof terrace): decking floor, railings instead of outer walls. */
  readonly outdoor?: boolean;
  /** What the room is for (layout documents); left out, the shipped name says (room-types.ts). */
  readonly type?: RoomType;
  /** Floor finish: a sprite name in the iso sheet and a flat colour fallback. */
  readonly floor: string;
  readonly colour: string;
}

/** A solid wall, clear glass, or frosted glass (see-through only above head height). */
export type WallKind = 'wall' | 'glass' | 'frosted';
export interface WallTile extends Tile {
  readonly kind: WallKind;
  /** Which way the wall runs through this tile. */
  readonly axis: 'x' | 'y';
  /** A doorway in the wall: drawn as a door frame, walkable. */
  readonly door?: boolean;
}

/** Every interior wall tile of a floor, doorways included and marked. Later runs win where they cross. */
export function wallSegments(runs: readonly WallRun[], doorways: readonly Tile[]): WallTile[] {
  const doors = new Set(doorways.map((d) => `${d.x},${d.y}`));
  const byTile = new Map<string, WallTile>();
  for (const w of runs) {
    for (let i = 0; i < w.len; i++) {
      const t = w.axis === 'x' ? { x: w.x + i, y: w.y } : { x: w.x, y: w.y + i };
      byTile.set(`${t.x},${t.y}`, { ...t, kind: w.kind, axis: w.axis, ...(doors.has(`${t.x},${t.y}`) ? { door: true } : {}) });
    }
  }
  return [...byTile.values()];
}

/** Where idle people take a break. */
export type BreakSpot = 'pingpong' | 'arcade' | 'snack' | 'terrace';
export const BREAK_SPOTS: readonly BreakSpot[] = ['pingpong', 'arcade', 'snack', 'terrace'];

/** Everywhere people stand to do something: tool stations, coffee, the coat rack, break spots and furniture uses. */
export type SlotStation = Exclude<StationId, 'desk' | 'here' | 'peer'> | 'coffee' | 'coatrack' | BreakSpot | UseStation;
