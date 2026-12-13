import type { Rect } from './office';

/**
 * Engineering's planning wall: the whiteboard, the build light and the file wall (a pinboard of
 * the files the agents touched), hung on a tall wall over the whiteboard spot. A spot laid out as
 * a row (5x1) stands against the back wall and the wall runs along x; a spot laid out as a column
 * (1x5) stands against the tall left wall and the wall runs along y.
 *
 * Either way it reads the same on screen, left to right: board, build light, file wall. On the
 * back wall that is increasing x; on the left wall, which rises to the right, it is decreasing y,
 * so the light and the file wall run on from the board toward the back of the building.
 */

export type WallSide = 'back' | 'left';

/** Tiles `from` .. `from + len - 1` along a wall: x on the back wall, y on the left wall. */
export interface WallSpan {
  readonly from: number;
  readonly len: number;
}

export interface PlanningWall {
  readonly side: WallSide;
  readonly board: WallSpan;
  readonly light: WallSpan;
  readonly files: WallSpan;
}

const LIGHT_LEN = 2;
const FILES_LEN = 3;

/** The planning wall for a whiteboard spot's footprint, or null without one. */
export function planningWall(spot: Rect | null): PlanningWall | null {
  if (!spot) return null;
  if (spot.w === 1 && spot.h > 1) {
    const board = { from: spot.y - 1, len: spot.h + 2 };
    const light = { from: board.from - LIGHT_LEN, len: LIGHT_LEN };
    return { side: 'left', board, light, files: { from: light.from - FILES_LEN, len: FILES_LEN } };
  }
  const board = { from: spot.x - 1, len: spot.w + 2 };
  const light = { from: board.from + board.len, len: LIGHT_LEN };
  return { side: 'back', board, light, files: { from: light.from + LIGHT_LEN, len: FILES_LEN } };
}

/** The whole stretch of wall the planning wall takes. */
export function planningStretch(p: PlanningWall): WallSpan {
  const spans = [p.board, p.light, p.files];
  const from = Math.min(...spans.map((s) => s.from));
  const to = Math.max(...spans.map((s) => s.from + s.len));
  return { from, len: to - from };
}

export function spanTiles(s: WallSpan): number[] {
  return Array.from({ length: s.len }, (_, i) => s.from + i);
}

/** Whether tile `t` along the wall lies in the span. */
export const inSpan = (s: WallSpan, t: number): boolean => t >= s.from && t < s.from + s.len;

/** Widths (tiles along the wall) of the fixed-size parts hung beside the board. */
export interface PartWidths {
  readonly status: number;
  readonly pinboard: number;
}

/**
 * Where each part hangs, in screen order along the stretch (u = 0 at its screen-left end, in tiles):
 * the board's [left, right] and the middles of the status screen, the clock (above the status
 * screen) and the pinboard. The board takes whatever the other parts leave, so it fills most of
 * the stretch; the gaps between parts are equal, the ends a little tighter.
 */
export interface PlanningLayout {
  readonly board: readonly [number, number];
  readonly status: number;
  readonly clock: number;
  readonly pinboard: number;
}

const END_GAP = 0.35;
const PART_GAP = 0.5;

export function planningLayout(p: PlanningWall, w: PartWidths): PlanningLayout {
  const len = planningStretch(p).len;
  const board = len - 2 * END_GAP - 2 * PART_GAP - w.status - w.pinboard;
  const status = END_GAP + board + PART_GAP + w.status / 2;
  const pinboard = status + w.status / 2 + PART_GAP + w.pinboard / 2;
  return { board: [END_GAP, END_GAP + board], status, clock: status, pinboard };
}

/** The tile coordinate along the wall of screen-order position u: x on the back wall, y (running backwards) on the left wall. */
export function alongWall(p: PlanningWall, u: number): number {
  const s = planningStretch(p);
  return p.side === 'back' ? s.from + u : s.from + s.len - u;
}
