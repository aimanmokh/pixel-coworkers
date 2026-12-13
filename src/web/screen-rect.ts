import { isoPoint } from './iso-proj';
import type { Item } from './iso-proj';

/** A screen box in scene px: x0, y0, x1, y1. */
export type Rect = readonly [x0: number, y0: number, x1: number, y1: number];

/** How high above its footprint anything indoors can reach on screen, in px. */
export const REACH_PX = 72;

/** The screen box a sorted item can paint into, generously. */
export function screenRect(box: NonNullable<Item['box']>): Rect {
  const pts = [isoPoint(box[0], box[1]), isoPoint(box[2], box[1]), isoPoint(box[2], box[3]), isoPoint(box[0], box[3])];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [Math.min(...xs) - 2, Math.min(...ys) - REACH_PX, Math.max(...xs) + 2, Math.max(...ys) + 2];
}

export const meets = (a: Rect, b: Rect): boolean => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
