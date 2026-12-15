import { ANIME_H, ANIME_W } from './types';

/**
 * The pixel grid the anime people are drawn on, and the number helpers the model needs. Colours
 * are packed as 0xAABBGGRR, the byte order of canvas image data; 0 is transparent.
 */

/** Model coordinates start this far inside the frame, so hair, signs and props have room. */
export const ORIGIN = 5;
/** The middle of a person, in model coordinates. */
export const CX = 6.5;

export class PixelGrid {
  readonly data = new Uint32Array(ANIME_W * ANIME_H);

  /** Paint one pixel in model coordinates; anything outside the frame is dropped. */
  px(x: number, y: number, colour: number): void {
    const fx = Math.trunc(x) + ORIGIN;
    const fy = Math.trunc(y) + ORIGIN;
    if (fx >= 0 && fx < ANIME_W && fy >= 0 && fy < ANIME_H) this.data[fy * ANIME_W + fx] = colour;
  }
  /** Where a model position is in `data`, or -1 outside the frame. */
  index(x: number, y: number): number {
    const fx = Math.trunc(x) + ORIGIN;
    const fy = Math.trunc(y) + ORIGIN;
    return fx >= 0 && fx < ANIME_W && fy >= 0 && fy < ANIME_H ? fy * ANIME_W + fx : -1;
  }
  /** The colour at a model position (0 outside the frame). */
  at(x: number, y: number): number {
    const fx = x + ORIGIN;
    const fy = y + ORIGIN;
    return fx >= 0 && fx < ANIME_W && fy >= 0 && fy < ANIME_H ? this.data[fy * ANIME_W + fx]! : 0;
  }
  row(y: number, from: number, to: number, colour: number): void {
    for (let x = from; x <= to; x++) this.px(x, y, colour);
  }
}

/** Every layer with nothing on it is this one, so kept layers cost no memory for it. */
const EMPTY = new PixelGrid();
export function orEmpty(grid: PixelGrid): PixelGrid {
  for (let i = 0; i < grid.data.length; i++) if (grid.data[i] !== 0) return grid;
  return EMPTY;
}

/** '#rrggbb' or 'rrggbb' to a packed colour. */
export function rgb(hex: string): number {
  const n = parseInt(hex.startsWith('#') ? hex.slice(1) : hex, 16);
  return ((0xff << 24) | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0;
}

/** Each channel moved toward white by `k`, truncated. */
export function glow(colour: number, k = 0.45): number {
  const up = (shift: number): number => {
    const v = (colour >>> shift) & 255;
    return Math.trunc(v + (255 - v) * k) << shift;
  };
  return ((0xff << 24) | up(16) | up(8) | up(0)) >>> 0;
}

/** `a` moved toward `b` by `k`, rounded per channel. */
export function mix(a: number, b: number, k: number): number {
  const at = (shift: number): number => Math.trunc(((a >>> shift) & 255) * (1 - k) + ((b >>> shift) & 255) * k + 0.5) << shift;
  return ((0xff << 24) | at(16) | at(8) | at(0)) >>> 0;
}

/** A colour taken toward black, keeping `k` of it. */
export const dim = (colour: number, k: number): number => mix(0xff000000, colour, k);

/** Round half up, also for negatives. */
export const rnd = (v: number): number => Math.floor(v + 0.5);

/** Remainder with the sign of the divisor. */
export function mod(a: number, b: number): number {
  const r = a % b;
  return r !== 0 && r < 0 !== b < 0 ? r + b : r;
}

/** An angle in radians brought into [-PI, PI). */
export const wrap = (a: number): number => mod(a + Math.PI, 2 * Math.PI) - Math.PI;

export const radians = (deg: number): number => deg * (Math.PI / 180);

/** A repeatable number in [0, 1) for a pair of coordinates. */
export const noise = (a: number, b: number): number => mod(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453, 1);
