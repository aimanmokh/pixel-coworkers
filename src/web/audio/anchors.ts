import { BOSS_SEAT, DOOR, FLOORS } from '../../core/building';
import { COLS, TILE, type FurnitureKind } from '../../core/office';
import { CROSSING, FAR_LANE_Y, NEAR_LANE_Y } from '../street-layout';
import type { AnchorId } from './manifest';
import type { WorldPoint } from './spatial';

/**
 * Where fixed sounds come from, in top-down world pixels: the piece of furniture that makes them
 * (read from the current layout, so a moved coffee machine is heard where it now stands), a room's
 * middle, or a spot on the street.
 */

/** The middle of a tile, in the world pixels people use (their y sits 6 px below the tile top). */
export const tilePoint = (tx: number, ty: number): WorldPoint => ({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE + 6 });

/** A street position given in tiles (vehicles, lanes): world pixels. */
export const streetPoint = (tx: number, ty: number): WorldPoint => ({ x: tx * TILE, y: ty * TILE + 6 });

function furniture(kind: FurnitureKind): WorldPoint | null {
  const f = FLOORS[0]?.furniture.find((p) => p.kind === kind);
  return f ? tilePoint(f.rect.x + f.rect.w / 2 - 0.5, f.rect.y + f.rect.h / 2 - 0.5) : null;
}

function room(name: string): WorldPoint | null {
  const r = FLOORS[0]?.rooms.find((q) => q.name === name)?.rect;
  return r ? tilePoint(r.x + r.w / 2 - 0.5, r.y + r.h / 2 - 0.5) : null;
}

const ROAD_MIDDLE = (NEAR_LANE_Y + FAR_LANE_Y) / 2;

const FIND: Readonly<Record<AnchorId, () => WorldPoint | null>> = {
  door: () => tilePoint(DOOR.x, DOOR.y),
  reception: () => furniture('reception') ?? room('Lobby'),
  boss: () => tilePoint(BOSS_SEAT.x, BOSS_SEAT.y),
  printer: () => furniture('printer') ?? room('Mail & print'),
  kiosk: () => furniture('kiosk') ?? room('Lobby'),
  server: () => furniture('rack') ?? room('Server room'),
  archive: () => room('Archive'),
  coffee: () => furniture('coffee') ?? room('Canteen'),
  fridge: () => furniture('fridge') ?? room('Canteen'),
  vending: () => furniture('vending') ?? room('Canteen'),
  pingpong: () => furniture('pingpong') ?? room('Game lounge'),
  arcade: () => furniture('arcade') ?? room('Game lounge'),
  canteen: () => room('Canteen'),
  engineering: () => room('Engineering'),
  street: () => streetPoint(COLS / 2, ROAD_MIDDLE),
  crossing: () => streetPoint((CROSSING.from + CROSSING.to) / 2, ROAD_MIDDLE),
  /** The sky over the back of the building. */
  sky: () => tilePoint(COLS / 2, 0),
};

export function anchorPoint(id: AnchorId): WorldPoint | null {
  return FIND[id]();
}

export const ANCHOR_IDS = Object.keys(FIND) as readonly AnchorId[];
