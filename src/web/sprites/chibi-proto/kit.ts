/**
 * Chibi prototype kit (docs/CHIBI.md). NOT registered in the game.
 *
 * Frame 24x32, anchor (12, 31) = the floor point between the feet (row 31 is the ground shadow).
 * At rest the head box (14x12, outline included) has its top-left at (5, 5); the neck point is the
 * head box's bottom centre, head + (7, 12) = (12, 17); the hip point is (12, 24).
 *
 * Layers use the same idea as the production library (people/anchors.ts), with chibi crops:
 *  - head layers (hair, headwear, glasses, faces): crop 18x18, anchor (2, 3) = head-box top-left
 *  - torso layers (tops, lanyard): crop 16x10, anchor (8, 2) = neck point
 *
 * Stamp characters: '.' = leave alone, '_' = erase, anything else = palette key.
 */
import { Canvas, type Rows } from '../people/kit';

export type View = 'se' | 'ne';
export type Build = 'slim' | 'average' | 'broad';
export type XY = readonly [x: number, y: number];

export const FRAME_W = 24;
export const FRAME_H = 32;
export const FEET: XY = [12, 31];
export const HEAD_REST: XY = [5, 5];
export const NECK_OFFSET: XY = [7, 12];
export const HEAD_CROP = { w: 18, h: 18, anchor: [2, 3] as XY };
export const TORSO_CROP = { w: 16, h: 10, anchor: [8, 2] as XY };

export interface Stamp {
  readonly rows: Rows;
  readonly x: number;
  readonly y: number;
}
export const at = (rows: Rows, x: number, y: number): Stamp => ({ rows, x, y });

/** Paint stamps in order onto a fresh frame and return its rows. */
export function paint(stamps: readonly (Stamp | undefined)[], w = FRAME_W, h = FRAME_H): string[] {
  const c = new Canvas(w, h);
  for (const s of stamps) if (s) c.draw(s);
  return c.rows();
}

/** Ground shadow: '*' on the transparent pixels of the last row between x0 and x1. */
export function withShadow(rows: readonly string[], x0: number, x1: number): string[] {
  const last = rows.length - 1;
  return rows.map((r, y) => (y !== last ? r : [...r].map((ch, x) => (ch === '.' && x >= x0 && x <= x1 ? '*' : ch)).join('')));
}

/** Mirror rows horizontally (for art drawn once and flipped, e.g. the right arm from the left one). */
export const flipRows = (rows: Rows): string[] => rows.map((r) => [...r].reverse().join(''));

/** Swap palette keys in rows (e.g. light key to shade key on a far-side part). */
export const swapKeys = (rows: Rows, map: Readonly<Record<string, string>>): string[] =>
  rows.map((r) => [...r].map((ch) => map[ch] ?? ch).join(''));

export const add = ([x, y]: XY, [dx, dy]: XY): XY => [x + dx, y + dy];
