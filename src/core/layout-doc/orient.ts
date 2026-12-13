import { WALL_ROWS, type Dir, type Rect, type Slot } from '../office';
import type { Tile } from '../path';
import type { Rotation, Side } from './types';

/**
 * Quarter turns, all pure. Rotation is clockwise as seen from above with x right and y down:
 * north -> east -> south -> west, up -> right -> down -> left. A cell (u, v) of a W x H box turns into
 * the turned box (H x W for 90 and 270) like this:
 *
 *    90: (H-1-v, u)      180: (W-1-u, H-1-v)      270: (v, W-1-u)
 *
 * Cells outside the box (a slot in front of a piece) turn the same way, so a piece's slots and seats
 * follow it. A turned rect is re-anchored at its new top-left tile.
 */

const DIRS: readonly Dir[] = ['up', 'right', 'down', 'left'];
const SIDE_ORDER: readonly Side[] = ['north', 'east', 'south', 'west'];

const steps = (r: Rotation): number => r / 90;

export function addRotation(a: Rotation, b: Rotation): Rotation {
  return (((a + b) % 360) as Rotation);
}

export function invertRotation(r: Rotation): Rotation {
  return (((360 - r) % 360) as Rotation);
}

export function rotateDir(d: Dir, r: Rotation): Dir {
  return DIRS[(DIRS.indexOf(d) + steps(r)) % 4]!;
}

export function rotateSide(s: Side, r: Rotation): Side {
  return SIDE_ORDER[(SIDE_ORDER.indexOf(s) + steps(r)) % 4]!;
}

/** The size of a w x h box after turning. */
export function rotatedSize(w: number, h: number, r: Rotation): [w: number, h: number] {
  return r === 90 || r === 270 ? [h, w] : [w, h];
}

/** A cell of a w x h box (relative to its corner) after the box turns by r. */
export function rotateCell(u: number, v: number, w: number, h: number, r: Rotation): [number, number] {
  if (r === 90) return [h - 1 - v, u];
  if (r === 180) return [w - 1 - u, h - 1 - v];
  if (r === 270) return [v, w - 1 - u];
  return [u, v];
}

/** A rect relative to a w x h box (it may stick out of it) after the box turns. */
export function rotateRectIn(q: Rect, w: number, h: number, r: Rotation): Rect {
  const [ax, ay] = rotateCell(q.x, q.y, w, h, r);
  const [bx, by] = rotateCell(q.x + q.w - 1, q.y + q.h - 1, w, h, r);
  return { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax) + 1, h: Math.abs(by - ay) + 1 };
}

export function rotateSlotIn(s: Slot, w: number, h: number, r: Rotation): Slot {
  const [x, y] = rotateCell(s.x, s.y, w, h, r);
  return { x, y, face: rotateDir(s.face, r) };
}

/** Inclusive tile bounds of a set of rects. */
export interface Bounds {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export function boundsOf(rects: readonly Rect[]): Bounds {
  if (rects.length === 0) return { x0: 0, y0: 0, x1: -1, y1: -1 };
  return {
    x0: Math.min(...rects.map((r) => r.x)),
    y0: Math.min(...rects.map((r) => r.y)),
    x1: Math.max(...rects.map((r) => r.x + r.w - 1)),
    y1: Math.max(...rects.map((r) => r.y + r.h - 1)),
  };
}

/** The footprint's top-left tile in the world frame: column 0 and rows 0..WALL_ROWS-1 are the tall back walls. */
export const WORLD_ORIGIN: Tile = { x: 1, y: WALL_ROWS };

/**
 * The world frame a footprint needs: one wall column left, WALL_ROWS wall rows behind, one column
 * right and four rows in front (the forecourt the shipped office has always had: COLS 30, ROWS 48).
 */
export interface WorldFrame {
  readonly cols: number;
  readonly rows: number;
}
export const FRONT_ROWS = 4;

export function frameFor(world: Bounds): WorldFrame {
  return { cols: world.x1 + 2, rows: world.y1 + 1 + FRONT_ROWS };
}

/**
 * Between a document's plan frame and the world frame: turn the plan by `orientation` inside its
 * footprint's bounding box, then shift the box so its top-left tile is WORLD_ORIGIN. Everything in
 * the plan (tiles, rects, slots, edges, pieces) maps through one of these.
 */
export interface PlanTransform {
  readonly orientation: Rotation;
  readonly frame: WorldFrame;
  tile(t: Tile): Tile;
  /** World tile back to the plan frame (the editor's pointer). */
  toPlan(t: Tile): Tile;
  rect(r: Rect): Rect;
  slot(s: Slot): Slot;
  dir(d: Dir): Dir;
  side(s: Side): Side;
}

/** `origin` is where the turned box's top-left tile lands: the world origin by default. */
export function planTransform(footprint: readonly Rect[], orientation: Rotation, origin: Tile = WORLD_ORIGIN): PlanTransform {
  const b = boundsOf(footprint);
  const w = b.x1 - b.x0 + 1;
  const h = b.y1 - b.y0 + 1;
  const [tw, th] = rotatedSize(w, h, orientation);
  const back = invertRotation(orientation);
  const tile = (t: Tile): Tile => {
    const [u, v] = rotateCell(t.x - b.x0, t.y - b.y0, w, h, orientation);
    return { x: u + origin.x, y: v + origin.y };
  };
  const toPlan = (t: Tile): Tile => {
    const [u, v] = rotateCell(t.x - origin.x, t.y - origin.y, tw, th, back);
    return { x: u + b.x0, y: v + b.y0 };
  };
  const rect = (r: Rect): Rect => {
    const q = rotateRectIn({ ...r, x: r.x - b.x0, y: r.y - b.y0 }, w, h, orientation);
    return { ...q, x: q.x + origin.x, y: q.y + origin.y };
  };
  return {
    orientation,
    frame: frameFor({ x0: origin.x, y0: origin.y, x1: origin.x + tw - 1, y1: origin.y + th - 1 }),
    tile,
    toPlan,
    rect,
    slot: (s) => ({ ...tile(s), face: rotateDir(s.face, orientation) }),
    dir: (d) => rotateDir(d, orientation),
    side: (s) => rotateSide(s, orientation),
  };
}

/** Which side of the PLAN faces the street (the world's south) for an orientation. */
export function streetSide(orientation: Rotation): Side {
  return rotateSide('south', invertRotation(orientation));
}

/** The orientation that puts this plan side on the street. */
export function orientationFor(street: Side): Rotation {
  const turns = (SIDE_ORDER.indexOf('south') - SIDE_ORDER.indexOf(street) + 4) % 4;
  return ((turns * 90) as Rotation);
}
