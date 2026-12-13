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
