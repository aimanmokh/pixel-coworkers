import type { BoardRow } from './whiteboard';

/**
 * The whiteboard's writing, in a plain sans-serif at screen resolution (client request: a normal
 * font, readable at fit zoom; every other sign stays in the pixel font). The scene is drawn at 1x
 * and scaled up, so text drawn into it would be a few blurred pixels; instead the board's place is
 * noted while the scene is drawn (placeBoardWriting) and the rows are written on the stage after
 * the scene is blitted, sheared to the wall's slope. Whatever stands in front of the board (a
 * person at the planning spot, a monitor) covers the writing: it is drawn only over pixels that
 * still show the board's white.
 */

export interface BoardPlacement {
  /** Scene pixel of the writing area's top-left (its screen-left end, at the top). */
  readonly origin: readonly [number, number];
  /** Screen-x extent of the writing area and its height up the wall (scene px). */
  readonly width: number;
  readonly height: number;
  /** +1: the wall falls to the right (back wall); -1: it rises to the right (left wall). */
  readonly slope: 1 | -1;
  readonly rows: readonly BoardRow[];
  readonly count: string;
  readonly t: number;
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface StageView {
  readonly scale: number;
  readonly ox: number;
  readonly oy: number;
}

let placed: BoardPlacement | null = null;

/** Note where the board was drawn this frame (null: no board). */
export function placeBoardWriting(p: BoardPlacement | null): void {
  placed = p;
}

/** The board noted this frame, once: a frame that draws no board writes nothing. */
export function takeBoardWriting(): BoardPlacement | null {
  const p = placed;
  placed = null;
  return p;
}

/** Board-face coordinates of scene pixel (x, y): along the wall from the origin and down from the top. */
export function faceCoords(p: BoardPlacement, x: number, y: number): [number, number] {
  const dx = x + 0.5 - p.origin[0];
  return [dx, y + 0.5 - p.origin[1] - (p.slope * dx) / 2];
}

export function insideBoard(p: BoardPlacement, x: number, y: number): boolean {
  const [u, v] = faceCoords(p, x, y);
  return u >= 0 && u <= p.width && v >= 0 && v <= p.height;
}

/** The scene-pixel box round the writing area. */
export function boardBox(p: BoardPlacement): Box {
  const rise = p.width / 2;
  const y0 = p.slope === 1 ? p.origin[1] : p.origin[1] - rise;
  return { x: Math.floor(p.origin[0]), y: Math.floor(y0), w: Math.ceil(p.width) + 1, h: Math.ceil(p.height + rise) + 1 };
}

const key = (d: Uint8ClampedArray, i: number): number => ((d[i]! >> 3) << 10) | ((d[i + 1]! >> 3) << 5) | (d[i + 2]! >> 3);

/** The board's own colour as it shows now (graded, lit): the commonest colour inside the writing area. */
function boardColour(d: Uint8ClampedArray, box: Box, p: BoardPlacement): number {
  const counts = new Map<number, number>();
  let best = -1;
  let most = 0;
  for (let y = 0; y < box.h; y += 1) {
    for (let x = 0; x < box.w; x += 1) {
      if (!insideBoard(p, box.x + x, box.y + y)) continue;
      const k = key(d, (y * box.w + x) * 4);
      const n = (counts.get(k) ?? 0) + 1;
      counts.set(k, n);
      if (n > most) [most, best] = [n, (y * box.w + x) * 4];
    }
  }
  return best;
}

/**
 * Per-pixel coverage for the writing (0 or 255, row by row over `box`): the board's pixels that
 * still show its white; anything else (a person, a monitor, a lamp's edge) stays unwritten.
 */
export function boardMask(d: Uint8ClampedArray, box: Box, p: BoardPlacement, tolerance = 36): Uint8ClampedArray {
  const out = new Uint8ClampedArray(box.w * box.h);
  const ref = boardColour(d, box, p);
  if (ref < 0) return out;
  for (let y = 0; y < box.h; y += 1) {
    for (let x = 0; x < box.w; x += 1) {
      const i = (y * box.w + x) * 4;
      const near = Math.abs(d[i]! - d[ref]!) + Math.abs(d[i + 1]! - d[ref + 1]!) + Math.abs(d[i + 2]! - d[ref + 2]!) <= tolerance;
      if (near && insideBoard(p, box.x + x, box.y + y)) out[y * box.w + x] = 255;
    }
  }
  return out;
}

