import type { Rotation } from './types';

/**
 * Which sprite draws a piece turned by `rot` in the WORLD frame (docs/EDITOR.md, "Piece orientation").
 * At rot 0 a piece's front (where its slots and seat are, as PIECES defines it) faces +y, toward the
 * camera's lower left; 270 faces +x, toward the lower right; 90 and 180 face away (-x, -y).
 * A horizontal mirror in 2:1 iso swaps the x and y axes, so a front sprite mirrored gives the other
 * front facing, and a back sprite mirrored the other back facing. Mirrored sprites need the light
 * fix iso-furniture's `turnedLook` applies (lit and shaded faces swap).
 */

export interface FacingSprites {
  /** Front toward +y (rot 0). Required. */
  readonly front: string;
  /** Front toward -y (rot 180), the back view; when missing, the front sprite stands in. */
  readonly back?: string;
  /** Dedicated sprites for 270 (front +x) and 90 (front -x); mirrored from front/back when missing. */
  readonly right?: string;
  readonly left?: string;
  /** Round or square-symmetric pieces: never mirrored, one sprite for every turn. */
  readonly symmetric?: boolean;
  /** Pieces with lettering or a handed shape: never mirrored (the front or back sprite as it is). */
  readonly noMirror?: boolean;
}

export interface SpriteChoice {
  readonly sprite: string;
  readonly flip: boolean;
  /** True when this is a stand-in (a back view drawn with the front sprite): fine, but worth a new variant. */
  readonly fallback: boolean;
}

export function spriteFor(f: FacingSprites, rot: Rotation): SpriteChoice {
  const pick = (sprite: string, flip: boolean, fallback = false): SpriteChoice => ({ sprite, flip, fallback });
  if (f.symmetric || rot === 0) return pick(f.front, false);
  const back = f.back ?? f.front;
  const backIsStandIn = f.back === undefined;
  if (rot === 180) return pick(back, false, backIsStandIn);
  if (rot === 270) return f.right ? pick(f.right, false) : f.noMirror ? pick(f.front, false, true) : pick(f.front, true);
  return f.left ? pick(f.left, false) : f.noMirror ? pick(back, false, true) : pick(back, true, backIsStandIn);
}
