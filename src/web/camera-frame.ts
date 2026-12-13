import { FRAME, insideFloor, onPlanApplied } from '../core/building';
import type { Rect } from './camera';
import { memoByPlan } from './plan-memo';
import { groundPoint, HALF_H, HALF_W, isoPoint, ISO_H, ISO_W, WALL_H } from './iso-proj';
import { BUS_STOP_X, NEAR_LANE_Y } from './street-layout';

/**
 * What the camera frames, in iso-canvas pixels: the building (floor, walls up to their tops, the
 * slab under the floor) and that plus one tile of pavement all round, for the fit view.
 */

const SLAB = 10;

/** Screen bounds of every floor tile with its wall height above and its slab below. */
export const buildingRect = memoByPlan((): Rect => {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let y = 0; y < FRAME.rows; y++) {
    for (let x = 0; x < FRAME.cols; x++) {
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
});

/**
 * The fit view: the building plus one tile of pavement on every side, widened just enough to take in
 * the bus at its stop as far as its middle door (so the doors, the destination band and the shelter
 * are in frame) and the near lane past the crossing, but no more, so people stay large.
 */
export function fitRect(b: Rect = buildingRect()): Rect {
  const pad = { x: b.x - 2 * HALF_W, y: b.y - 2 * HALF_H, w: b.w + 4 * HALF_W, h: b.h + 4 * HALF_H };
  const [busX] = groundPoint(BUS_STOP_X, NEAR_LANE_Y + 1.25);
  const left = Math.min(pad.x, Math.floor(busX) - HALF_W / 2);
  return { x: left, y: pad.y, w: pad.x + pad.w - left, h: pad.h };
}

/** The whole picture (live: it follows the building's frame). */
export let SCENE_RECT: Rect = { x: 0, y: 0, w: ISO_W, h: ISO_H };
onPlanApplied(() => {
  SCENE_RECT = { x: 0, y: 0, w: ISO_W, h: ISO_H };
});
