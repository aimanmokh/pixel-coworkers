import type { Dir } from '../core/office';
import type { Point } from './boss-motion';
import { HALF_H, HALF_W } from './iso-proj';

/**
 * Walk-as-Boss keys and facing: WASD and the arrows point straight along the screen (W is up the
 * screen), two keys a screen diagonal; the direction becomes a unit vector on the floor grid, so
 * the boss walks every way at the same pace (isoPoint: +x runs down-right, +y down-left). The
 * sprite faces one of four ways along the grid axes; any heading picks the closest. Pure.
 */

const SCREEN: Readonly<Record<string, readonly [number, number]>> = {
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

const norm = (key: string): string => (key.length === 1 ? key.toLowerCase() : key);
const sign = (n: number): number => (n > 0 ? 1 : n < 0 ? -1 : 0);

const unit = (v: Point): Point | null => {
  const n = Math.hypot(v.x, v.y);
  return n < 1e-9 ? null : { x: v.x / n, y: v.y / n };
};

export function isSteerKey(key: string): boolean {
  return Object.hasOwn(SCREEN, norm(key));
}

/** The screen direction the held keys point (a unit vector, +y down the screen), or null. */
export function heldScreen(held: ReadonlySet<string>): Point | null {
  const keys = new Set([...held].map(norm).filter((k) => Object.hasOwn(SCREEN, k)));
  let sx = 0;
  let sy = 0;
  for (const k of keys) {
    sx += SCREEN[k]![0];
    sy += SCREEN[k]![1];
  }
  return unit({ x: sign(sx), y: sign(sy) });
}

/** A screen direction as a unit vector on the floor grid (the inverse of the iso projection). */
export function screenToGrid(v: Point): Point {
  const a = v.x / HALF_W;
  const b = v.y / HALF_H;
  return unit({ x: (a + b) / 2, y: (b - a) / 2 }) ?? { x: 0, y: 0 };
}

/** The floor-grid unit vector the held keys walk the boss, or null. */
export function heldVector(held: ReadonlySet<string>): Point | null {
  const s = heldScreen(held);
  return s ? screenToGrid(s) : null;
}

/** Each facing's heading on the grid, in degrees (atan2 of y, x). */
const HEADING: Readonly<Record<Dir, number>> = { right: 0, down: 90, left: 180, up: 270 };
/** Drawn on the left half of the screen (the sprite looks up-left or down-left). */
const LEFT_SIDE: ReadonlySet<Dir> = new Set<Dir>(['left', 'down']);
/** The facing held stays until the heading is this far past the halfway mark (degrees). */
const HOLD_DEG = 15;

const gap = (a: number, b: number): number => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

/** The sprite facing closest to a heading on the grid; `prev` wins near a boundary and breaks ties. */
export function facingFor(v: Point, prev: Dir): Dir {
  if (Math.hypot(v.x, v.y) < 1e-9) return prev;
  const deg = (Math.atan2(v.y, v.x) * 180) / Math.PI;
  if (gap(deg, HEADING[prev]) <= 45 + HOLD_DEG) return prev;
  const ranked = (Object.keys(HEADING) as Dir[]).sort((p, q) => rank(deg, p, prev) - rank(deg, q, prev));
  return ranked[0]!;
}

/** Order by closeness; within a hair, the facing on the same side of the screen as `prev` first. */
function rank(deg: number, d: Dir, prev: Dir): number {
  const sameSide = LEFT_SIDE.has(d) === LEFT_SIDE.has(prev) ? 0 : 1e-3;
  return Math.round(gap(deg, HEADING[d]) * 1e4) / 1e4 + sameSide;
}
