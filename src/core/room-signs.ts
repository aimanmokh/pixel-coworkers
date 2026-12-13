import type { FloorPlan } from './floorplan';
import type { Rect } from './office';
import { PLATE_ADVANCE, PLATE_GLYPH, PLATE_HIGH, plateLines, plateSpot } from './room-plates';
import { hides, near, occluders, type Box, type Occluder } from './room-sign-cover';
import { isFloorPatch, typeOfRoom } from './room-types';

/**
 * Where each room's name is painted on the floor (UI-04, PPL-03). The words lie along the room's
 * x axis, or along its y axis when no x run is clear: big where they fit, else small, else in two
 * short lines of the tiny font. Every
 * point under the letters must be the room's own open floor (no furniture, chair, rug or wall),
 * and nothing may stand in front of it on screen: no piece, chair, wall or facade whose silhouette
 * reaches over it (room-sign-cover). Of the clear spots, the one nearest the room's middle wins.
 * A room with no clear floor at all gets a name plate on a wall by its door. Rooms too small to label
 * (and corridors, open air) get nothing. Pure, so every room of every layout can be tested.
 */

export interface RoomSign {
  readonly name: string;
  /** Tile-space centre of the words (fractional). */
  readonly x: number;
  readonly y: number;
  /** Screen pixels per font pixel (1 for tiny names and plates). */
  readonly scale: 1 | 2;
  /** The floor axis the words run along ('x': down-right on screen, 'y': up-right). */
  readonly axis: 'x' | 'y';
  /**
   * 'floor': the pixel font on the floor; 'tiny': two short lines of the tiny font on the floor;
   * 'plate': no floor spot was clear, a name plate on a wall (x, y: the foot of its centre on the face).
   */
  readonly kind: 'floor' | 'tiny' | 'plate';
  /** Plates only: screen px from the floor to the plate's bottom edge. */
  readonly foot?: number;
}

/** Rooms smaller than this (in tiles) get no floor name. */
export const MIN_SIGN_TILES = 25;

/** The pixel font (web/pixel-font): glyph height and advance. */
export const GLYPH_PX = 7;
const ADVANCE_PX = 6;
/** Screen px a tile advances along a floor axis. */
const TILE_SPAN = 16;
/** Px of slack round the words, for whole-pixel rounding of the art. */
const SLACK_PX = 2;
/** Cache resolution for clear floor points, per tile. */
const RES = 32;
/** Sample step under the words, in tiles (2 screen px). */
const STEP = 1 / 8;
/** Prefer words along x (they read left to right, down the floor) unless y is much nearer the middle. */
const Y_AXIS_PENALTY = 1.5;

const textPx = (text: string): number => (text.length === 0 ? 0 : text.length * ADVANCE_PX - 1);
const inRect = (r: Rect, x: number, y: number): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** Name of the room a tile belongs to (first match wins, as when the floor is painted). */
export function roomAt(plan: FloorPlan, x: number, y: number): string | null {
  return plan.rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => inRect(q, x, y)))?.name ?? null;
}

type LabelShape = Pick<RoomSign, 'name' | 'x' | 'y' | 'scale' | 'axis' | 'kind'>;

/** Half the words' length along their axis and half their height across it, in tiles, with a pixel of slack (whole-pixel rounding). */
function labelExtent(sign: Pick<RoomSign, 'name' | 'scale' | 'kind'>): { along: number; across: number } {
  const [w, h] = sign.kind === 'tiny' ? tinyBlock(sign.name) : [textPx(sign.name.toUpperCase()) * sign.scale, GLYPH_PX * sign.scale];
  return { along: (w + SLACK_PX) / TILE_SPAN / 2, across: (h + SLACK_PX) / TILE_SPAN / 2 };
}

/** Width and height in px of a name set as tiny lines. */
function tinyBlock(name: string): [number, number] {
  const lines = plateLines(name);
  return [Math.max(...lines.map((l) => l.length * PLATE_ADVANCE - 1)), lines.length * (PLATE_GLYPH + 1) - 1];
}

/**
 * Floor offsets from the words' centre to every sample point under them (every STEP), as x, y
 * pairs. A pixel a/16 tiles along words running along x, u/16 up its line, lies at (a + u, u) on
 * the floor; along y it lies at (u, u - a).
 */
function offsetsOf(sign: Omit<LabelShape, 'x' | 'y'>): Float64Array {
  const { along, across } = labelExtent(sign);
  const as = steps(along);
  const us = steps(across);
  const out = new Float64Array(as.length * us.length * 2);
  let i = 0;
  for (const u of us) {
    for (const a of as) {
      out[i++] = sign.axis === 'x' ? a + u : u;
      out[i++] = sign.axis === 'x' ? u : u - a;
    }
  }
  return out;
}

function allAt(x: number, y: number, offsets: Float64Array, ok: (x: number, y: number) => boolean): boolean {
  for (let i = 0; i < offsets.length; i += 2) if (!ok(x + offsets[i]!, y + offsets[i + 1]!)) return false;
  return true;
}

/** -h .. h every STEP, both ends included. */
function steps(h: number): number[] {
  const out = [0, -h, h];
  for (let v = Math.ceil(-h / STEP) * STEP; v < h; v += STEP) out.push(v);
  return out;
}

interface RoomFloor {
  readonly name: string;
  readonly own: readonly { x: number; y: number }[];
  /** A floor point is clear: the room's own open floor with nothing in front of it. */
  clear(x: number, y: number): boolean;
}

function roomFloor(plan: FloorPlan, name: string, taken: ReadonlySet<string>, blocked: (x: number, y: number) => boolean, all: readonly Occluder[]): RoomFloor {
  const room = plan.rooms.find((r) => r.name === name)!;
  const own: { x: number; y: number }[] = [];
  for (const q of [room.rect, ...(room.more ?? [])])
    for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) if (roomAt(plan, x, y) === name) own.push({ x, y });
  // A room wholly under earlier rooms owns no floor: nothing to sign (roomSigns drops it)
  if (own.length === 0) return { name, own, clear: () => false };
  const open = new Set(own.filter((t) => !taken.has(`${t.x},${t.y}`) && !blocked(t.x, t.y)).map((t) => `${t.x},${t.y}`));
  const area: Box = [Math.min(...own.map((t) => t.x)), Math.min(...own.map((t) => t.y)), Math.max(...own.map((t) => t.x)) + 1, Math.max(...own.map((t) => t.y)) + 1];
  const local = near(all, area);
  const byTile = new Map<string, Occluder[]>(own.map((t) => [`${t.x},${t.y}`, near(local, [t.x, t.y, t.x + 1, t.y + 1])]));
  // Clear or not, cached per 1/32 tile over the room's box (0: not yet known, 1: clear, 2: not).
  const cols = (area[2] - area[0]) * RES + 1;
  const memo = new Int8Array(cols * ((area[3] - area[1]) * RES + 1));
  const clear = (x: number, y: number): boolean => {
    const i = Math.round((x - area[0]) * RES), j = Math.round((y - area[1]) * RES);
    if (i < 0 || j < 0 || i >= cols || j * cols + i >= memo.length) return false;
    if (memo[j * cols + i] === 0) {
      const at = `${Math.floor(x)},${Math.floor(y)}`;
      memo[j * cols + i] = open.has(at) && !(byTile.get(at) ?? []).some((o) => hides(o, x, y)) ? 1 : 2;
    }
    return memo[j * cols + i] === 1;
  };
  return { name, own, clear };
}

/** Tiles under anything at all: furniture of every kind (rugs too) and every chair. */
function takenTiles(plan: FloorPlan): Set<string> {
  const out = new Set<string>();
  for (const f of plan.furniture) for (let y = f.rect.y; y < f.rect.y + f.rect.h; y++) for (let x = f.rect.x; x < f.rect.x + f.rect.w; x++) out.add(`${x},${y}`);
  for (const s of [...plan.seats, ...plan.desks.map((d) => d.seat)]) out.add(`${s.x},${s.y}`);
  return out;
}

/** Spots tried in each tile: every quarter tile. */
const OFFSETS: readonly (readonly [number, number])[] = [0, 0.25, 0.5, 0.75].flatMap((a) => [0, 0.25, 0.5, 0.75].map((b) => [a, b] as const));

/** The clear spot nearest the room's middle for words at `scale` along `axis`, with its score. */
function bestSpot(room: RoomFloor, scale: 1 | 2, axis: 'x' | 'y', kind: 'floor' | 'tiny'): { sign: RoomSign; score: number } | null {
  const cx = room.own.reduce((n, t) => n + t.x, 0) / room.own.length + 0.5;
  const cy = room.own.reduce((n, t) => n + t.y, 0) / room.own.length + 0.5;
  let best: { sign: RoomSign; score: number } | null = null;
  const offsets = offsetsOf({ name: room.name, scale, axis, kind });
  for (const t of room.own) {
    for (const [dx, dy] of OFFSETS) {
      const sign: RoomSign = { name: room.name, x: t.x + dx, y: t.y + dy, scale, axis, kind };
      const score = Math.hypot(sign.x - cx, sign.y - cy) + (axis === 'y' ? Y_AXIS_PENALTY : 0);
      if (best && score >= best.score) continue;
      if (allAt(sign.x, sign.y, offsets, room.clear)) best = { sign, score };
    }
  }
  return best;
}

/** Big words, then small, then tiny: the first size with a clear spot, nearer the middle winning. */
function signFor(room: RoomFloor, plate: () => RoomSign): RoomSign {
  for (const [scale, kind] of SIZES) {
    const spots = [bestSpot(room, scale, 'x', kind), bestSpot(room, scale, 'y', kind)].filter((s) => s !== null);
    spots.sort((a, b) => a.score - b.score);
    if (spots[0]) return spots[0].sign;
  }
  return plate();
}

const SIZES: readonly (readonly [1 | 2, 'floor' | 'tiny'])[] = [[2, 'floor'], [1, 'floor'], [1, 'tiny']];

/** The room's name plate beside one of its doors; failing that, on its back (-y) wall's middle. */
function plateFor(plan: FloorPlan, name: string, all: readonly Occluder[]): RoomSign {
  const room = plan.rooms.find((r) => r.name === name)!;
  const spot = plateSpot(plan, name, (x, y) => roomAt(plan, x, y) === name, all);
  if (spot) return { name, ...spot, scale: 1, kind: 'plate' };
  return { name, x: room.rect.x + room.rect.w / 2, y: room.rect.y - 0.28, scale: 1, axis: 'x', kind: 'plate', foot: PLATE_HIGH };
}

/** A floor name (or, failing that, a wall plate) for every labelled room: not corridors, open air or rooms below MIN_SIGN_TILES. */
export function roomSigns(plan: FloorPlan, blocked: (x: number, y: number) => boolean): RoomSign[] {
  const taken = takenTiles(plan);
  const all = occluders(plan);
  return plan.rooms
    .filter((r) => typeOfRoom(r) !== 'corridor' && !r.outdoor && !isFloorPatch(r, plan))
    .map((r) => roomFloor(plan, r.name, taken, blocked, all))
    .filter((room) => room.own.length >= MIN_SIGN_TILES)
    .map((room) => signFor(room, () => plateFor(plan, room.name, all)));
}
