import { WALL_ROWS } from '../core/office';
import type { WallSide, WallSpan } from '../core/planning-wall';
import { drawSprite, hasSprite } from './atlas';
import { isoPoint, poly } from './iso-proj';

/**
 * The face of a tall back wall, as the room sees it, for drawing things hung on it pixel-true.
 * The back wall runs along x and falls half a pixel per pixel to the right; the left wall runs
 * along y and rises to the right (its tile coordinate grows toward the viewer, on screen to the
 * left). Flat art made for the back wall hangs on the left wall re-stepped up the slope
 * (sprites/wall-left), so its 2:1 staircase stays crisp and its light stays top-left.
 */

export interface WallFace {
  readonly side: WallSide;
  /** +1: the face falls to the right (back wall); -1: it rises to the right (left wall). */
  readonly slope: 1 | -1;
  /** Screen point `h` px up the face at tile coordinate `t` along the wall, on whole pixels. */
  at(t: number, h: number): [number, number];
}

const onPixels = ([x, y]: [number, number], h: number): [number, number] => [Math.round(x), Math.round(y - h)];

export const BACK_FACE: WallFace = { side: 'back', slope: 1, at: (t, h) => onPixels(isoPoint(t, WALL_ROWS), h) };
/** The left wall's face is the footprint's x = 1 edge (column 0 is the wall itself). */
export const LEFT_FACE: WallFace = { side: 'left', slope: -1, at: (t, h) => onPixels(isoPoint(1, t), h) };

export const faceOf = (side: WallSide): WallFace => (side === 'left' ? LEFT_FACE : BACK_FACE);

/** Moving right on screen is +t on the back wall and -t on the left wall. */
export const rightward = (f: WallFace): 1 | -1 => f.slope;

/** The span's ends as tile coordinates [screen-left, screen-right]. */
export function screenEnds(f: WallFace, from: number, to: number): [number, number] {
  return f.side === 'back' ? [from, to] : [to, from];
}

/** The middle of a span along the wall. */
export const spanMiddle = (s: WallSpan): number => s.from + s.len / 2;

/** A flat quad on the face between tile coordinates a and b, heights lo to hi (px). */
export function faceQuad(ctx: CanvasRenderingContext2D, f: WallFace, a: number, b: number, lo: number, hi: number, fill: string, outline = true): void {
  poly(ctx, [f.at(a, lo), f.at(b, lo), f.at(b, hi), f.at(a, hi)], fill, outline);
}

interface HangOptions {
  readonly frame?: number;
  readonly recolor?: Record<string, string>;
  readonly recolorKey?: string;
}

/**
 * A back-wall sprite (anchor bottom-centre where it touches the wall) hung at tile coordinate `t`,
 * `h` px up. On the left wall it is drawn re-stepped up the wall (its "-left" variant, ENG-06), so
 * its light stays top-left; mirrored only when there is no such variant.
 */
export function hangSprite(ctx: CanvasRenderingContext2D, f: WallFace, name: string, t: number, h: number, o: HangOptions = {}): void {
  const left = f.side === 'left' && hasSprite(`${name}-left`) ? `${name}-left` : null;
  const sprite = left ?? name;
  if (!hasSprite(sprite)) return;
  const [x, y] = f.at(t, h);
  drawSprite(ctx, sprite, x, y, { ...o, flip: f.side === 'left' && !left });
}

/** The clock's frame for the hour: the same on both walls, as the left wall's clock is re-stepped, not mirrored. */
export function clockFrame(_f: WallFace, hour: number): number {
  return Math.floor(hour) % 12;
}
