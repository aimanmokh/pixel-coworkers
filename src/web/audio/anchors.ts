import { BOSS_SEAT, DOOR, FLOORS, FRAME } from '../../core/building';
import type { RoomType } from '../../core/layout-doc/types';
import { TILE, type FurnitureKind } from '../../core/office';
import { roomsOfType } from '../../core/room-types';
import { rectTiles } from '../../core/plan-derive';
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

/** The middle of the first room of this type (all its areas, so an L-shaped room's middle is in it on average). */
function room(type: RoomType): WorldPoint | null {
  const r = FLOORS[0] ? roomsOfType(FLOORS[0], type)[0] : undefined;
  if (!r) return null;
  const tiles = [r.rect, ...(r.more ?? [])].flatMap(rectTiles);
  const mid = (k: 'x' | 'y'): number => tiles.reduce((n, t) => n + t[k], 0) / tiles.length;
  return tilePoint(mid('x'), mid('y'));
}

const roadMiddle = (): number => (NEAR_LANE_Y + FAR_LANE_Y) / 2;

const FIND: Readonly<Record<AnchorId, () => WorldPoint | null>> = {
  door: () => tilePoint(DOOR.x, DOOR.y),
  reception: () => furniture('reception') ?? room('lobby'),
  boss: () => tilePoint(BOSS_SEAT.x, BOSS_SEAT.y),
  printer: () => furniture('printer') ?? room('mail'),
  kiosk: () => furniture('kiosk') ?? room('lobby'),
  server: () => furniture('rack') ?? room('server'),
  archive: () => room('archive'),
  coffee: () => furniture('coffee') ?? room('canteen'),
  fridge: () => furniture('fridge') ?? room('canteen'),
  vending: () => furniture('vending') ?? room('canteen'),
  pingpong: () => furniture('pingpong') ?? room('lounge'),
  arcade: () => furniture('arcade') ?? room('lounge'),
  canteen: () => room('canteen'),
  engineering: () => room('work'),
  street: () => streetPoint(FRAME.cols / 2, roadMiddle()),
  crossing: () => streetPoint((CROSSING.from + CROSSING.to) / 2, roadMiddle()),
  /** The sky over the back of the building. */
  sky: () => tilePoint(FRAME.cols / 2, 0),
};

export function anchorPoint(id: AnchorId): WorldPoint | null {
  return FIND[id]();
}

export const ANCHOR_IDS = Object.keys(FIND) as readonly AnchorId[];
