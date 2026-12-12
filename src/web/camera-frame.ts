import { insideFloor } from '../core/building';
import { COLS, ROWS } from '../core/office';
import type { Rect } from './camera';
import { HALF_H, HALF_W, isoPoint, ISO_H, ISO_W, WALL_H } from './iso-proj';

/**
 * What the camera frames, in iso-canvas pixels: the building (floor, walls up to their tops, the
 * slab under the floor) and that plus one tile of pavement all round, for the fit view.
 */

const SLAB = 10;

/** Screen bounds of every floor tile with its wall height above and its slab below. */
export function buildingRect(): Rect {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!insideFloor(x, y)) continue;
      for (const [px, py] of [isoPoint(x, y), isoPoint(x + 1, y), isoPoint(x + 1, y + 1), isoPoint(x, y + 1)]) {
        x0 = Math.min(x0, px);
        x1 = Math.max(x1, px);
        y0 = Math.min(y0, py - WALL_H);
        y1 = Math.max(y1, py + SLAB);
      }
    }
  }
  return Number.isFinite(x0) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: ISO_W, h: ISO_H };
}

/** The building plus one tile of pavement on every side. */
export function fitRect(b: Rect = buildingRect()): Rect {
  return { x: b.x - 2 * HALF_W, y: b.y - 2 * HALF_H, w: b.w + 4 * HALF_W, h: b.h + 4 * HALF_H };
}

export const SCENE_RECT: Rect = { x: 0, y: 0, w: ISO_W, h: ISO_H };
