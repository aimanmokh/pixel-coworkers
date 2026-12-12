import { HALF_H, HALF_W } from './iso-proj';

/**
 * Detail never hides the people (the lobby detail pass, LOB-38): a tall piece of furniture with
 * someone standing behind it, where the piece covers their body on screen, is drawn see-through,
 * more so when that person needs you. Pure geometry on tile footprints, for any tall piece.
 */

/** Pieces shorter than this (px above the floor) never hide a person (34 px) enough to matter. */
export const TALL_PX = 28;
export const FADE_ALPHA = 0.45;
export const FADE_WAITING_ALPHA = 0.25;
/** A person's height on screen and half their width, in px. */
const PERSON_PX = 34;
const PERSON_HALF_W = 6;
/** Overlap with the body (px) before a piece counts as hiding someone. */
const MIN_COVER_PX = 10;

export interface FadeTarget {
  /** Tile position of the person's feet. */
  readonly x: number;
  readonly y: number;
  /** Waiting on the user: fade harder so the needs-you marker reads. */
  readonly waiting: boolean;
}

type Box = readonly [x0: number, y0: number, x1: number, y1: number];

/** Does the piece (footprint `b`, `height` px tall) cover at least part of this person's body on screen? */
function hides(b: Box, height: number, p: FadeTarget): boolean {
  const col = (p.x - p.y) * HALF_W;
  const left = (b[0] - b[3]) * HALF_W;
  const right = (b[2] - b[1]) * HALF_W;
  if (col + PERSON_HALF_W <= left || col - PERSON_HALF_W >= right) return false;
  // Standing on the +x or +y side of the footprint puts a person in front of every part of it.
  if (p.x >= b[2] || p.y >= b[3]) return false;
  const feet = (p.x + p.y) * HALF_H;
  const front = (b[2] + b[3]) * HALF_H;
  const top = (b[0] + b[1]) * HALF_H - height;
  return feet - top >= MIN_COVER_PX && feet - PERSON_PX < front;
}

/** The alpha to draw a piece with: 1, or see-through when it hides someone. */
export function fadeAlpha(box: Box, height: number, people: readonly FadeTarget[]): number {
  if (height < TALL_PX) return 1;
  let alpha = 1;
  for (const p of people) {
    if (!hides(box, height, p)) continue;
    alpha = Math.min(alpha, p.waiting ? FADE_WAITING_ALPHA : FADE_ALPHA);
  }
  return alpha;
}
