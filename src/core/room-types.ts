import type { FloorPlan } from './floorplan';
import { roomTypeOf } from './layout-doc/migrate';
import type { RoomType } from './layout-doc/types';
import type { Rect, Room } from './office';

/**
 * Room behaviour by TYPE, never by name (docs/EDITOR.md, rule 3): the canteen is whatever room is
 * typed 'canteen', however the user named it. Rooms from a layout document carry their type; the
 * shell in code (and anything older) falls back to the shipped names (roomTypeOf).
 */

export function typeOfRoom(room: Pick<Room, 'name' | 'outdoor' | 'type'>): RoomType {
  return room.type ?? roomTypeOf(room);
}

const inRect = (r: Rect, x: number, y: number): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** The room a tile belongs to (first match wins, as when the floor is painted). */
export function roomAtTile(plan: Pick<FloorPlan, 'rooms'>, x: number, y: number): Room | undefined {
  return plan.rooms.find((r) => inRect(r.rect, x, y) || (r.more ?? []).some((q) => inRect(q, x, y)));
}

export function roomTypeAt(plan: Pick<FloorPlan, 'rooms'>, x: number, y: number): RoomType | null {
  const room = roomAtTile(plan, x, y);
  return room ? typeOfRoom(room) : null;
}

const areaOf = (r: Room): number => [r.rect, ...(r.more ?? [])].reduce((n, q) => n + q.w * q.h, 0);

/**
 * A floor painted over part of a room is stored as a carve-out room of the host's type named
 * "<Room> floor" or "<Room> floor 2" (the building tools). It is part of its host, not a room of its own: no sign, and
 * never the room a type lookup finds while the real room is there.
 */
export function isFloorPatch(room: Pick<Room, 'name'>, plan?: Pick<FloorPlan, 'rooms'>): boolean {
  const host = floorPatchHost(room.name);
  return host !== null && (plan === undefined || plan.rooms.some((r) => r.name === host));
}

/** The host room's name a patch name ("Corridor floor", "Corridor floor 2") points at, or null. */
export function floorPatchHost(name: string): string | null {
  return /^(.+) floor(?: \d+)?$/.exec(name)?.[1] ?? null;
}

/** Rooms of a type, the real rooms before floor patches and the largest first. */
export function roomsOfType(plan: Pick<FloorPlan, 'rooms'>, type: RoomType): Room[] {
  const rank = (r: Room): number => (isFloorPatch(r, plan) ? 1 : 0);
  return plan.rooms.filter((r) => typeOfRoom(r) === type).sort((a, b) => rank(a) - rank(b) || areaOf(b) - areaOf(a));
}

/** THE room of a type: the largest real one (a floor patch only when nothing else has the type). */
export function firstRoomOfType(plan: Pick<FloorPlan, 'rooms'>, type: RoomType): Room | undefined {
  return roomsOfType(plan, type)[0];
}

/** The type of the room with this name ('other' when no room has it): for code that already holds a room's name. */
export function roomTypeNamed(plan: Pick<FloorPlan, 'rooms'>, name: string | null): RoomType | null {
  const room = name === null ? undefined : plan.rooms.find((r) => r.name === name);
  return room ? typeOfRoom(room) : null;
}

/** Whether a tile lies in a room of this type. */
export function inRoomOfType(plan: Pick<FloorPlan, 'rooms'>, type: RoomType, x: number, y: number): boolean {
  return roomTypeAt(plan, x, y) === type;
}

/** A plan whose rooms carry these types (one per room, in order); rooms past the list keep theirs. */
export function withRoomTypes(plan: FloorPlan, types: readonly RoomType[]): FloorPlan {
  return { ...plan, rooms: plan.rooms.map((r, i) => (types[i] ? { ...r, type: types[i] } : r)) };
}
