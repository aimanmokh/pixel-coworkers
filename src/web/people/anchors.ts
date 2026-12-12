import { FEET as ART_FEET, HEAD, headAt as artHead, hipAt as artHip, NECK_OFFSET as ART_NECK_OFFSET, neckAt as artNeck } from '../sprites/people/anchors';
import { postureOf, type Anim, type Posture } from './poses';

/**
 * Per-frame anchors for the composer (docs/CHARACTERS.md section 11, docs/CHIBI.md). The art's
 * tables in src/web/sprites/people/anchors.ts are generated with the bodies; a body without an entry
 * (none today) falls back to the rest anchors of its posture.
 */

export type Point = readonly [x: number, y: number];

export const NECK_OFFSET: Point = ART_NECK_OFFSET;
export const FEET: Point = ART_FEET;

const REST_HEAD: Readonly<Record<Posture, Point>> = { upright: [5, 5], seated: [5, 5], asleep: [6, 10] };
const REST_HIP: Point = [12, 24];

/**
 * Seated people are drawn this far from their seat point (the chair tile centre), unmirrored; the x
 * mirrors with the sprite. The art already sits the hips at chair height, so this only nudges them
 * onto the cushion.
 */
export const SEAT_OFFSET: Point = [0, 0];

export function seatOffset(anim: Anim, flip: boolean): Point {
  if (postureOf(anim) === 'upright') return [0, 0];
  return [flip ? -SEAT_OFFSET[0] : SEAT_OFFSET[0], SEAT_OFFSET[1]];
}

export function headAt(body: string, anim: Anim, frame: number): Point {
  return HEAD[body] ? artHead(body, frame) : REST_HEAD[postureOf(anim)];
}

export function neckAt(body: string, anim: Anim, frame: number): Point {
  if (HEAD[body]) return artNeck(body, frame);
  const [hx, hy] = headAt(body, anim, frame);
  return [hx + NECK_OFFSET[0], hy + NECK_OFFSET[1]];
}

/** Where the skirt layer's anchor goes. */
export function hipAt(body: string, frame: number): Point {
  return HEAD[body] ? artHip(body, frame) : REST_HIP;
}

/** True when the art lists anchors for this body (tests check every registered body has them). */
export function hasArtAnchors(body: string): boolean {
  return HEAD[body] !== undefined;
}
