import { HEAD as ART_HEAD, HIP_OVERRIDE, NECK_OFFSET as ART_NECK_OFFSET, NECK_OVERRIDE } from '../sprites/people/anchors';
import { postureOf, type Anim, type Posture } from './poses';
import type { View } from './names';

/**
 * Per-frame anchors (docs/CHARACTERS.md section 11) for the composer. The art's tables in
 * src/web/sprites/people/anchors.ts (keyed by the full body sprite name) come first; the
 * prototype bodies, and bodies the art has not listed yet, use the design-doc values below
 * (keyed person-<anim>-<view>), then a default per posture.
 */

export type Point = readonly [x: number, y: number];

export const NECK_OFFSET: Point = ART_NECK_OFFSET;
export const FEET: Point = [12, 39];
/** The tall variant duplicates this row twice (legs 2 px longer). */
export const STRETCH_ROW = 33;

/** Design-doc anchors by animation, for bodies without their own entry (the prototype idles). */
export const DOC_HEAD: Readonly<Record<string, readonly Point[]>> = {
  'person-idle-se': [[6, 5], [6, 6]],
  'person-idle-ne': [[6, 5], [6, 6]],
  'person-walk-se': [[6, 5], [6, 4], [6, 5], [6, 4]],
  'person-walk-ne': [[6, 5], [6, 4], [6, 5], [6, 4]],
  'person-sit-se': [[6, 13], [6, 14]],
  'person-sit-ne': [[6, 13], [6, 14]],
  'person-sit-type-se': [[6, 13], [6, 13]],
  'person-sit-type-ne': [[6, 13], [6, 13]],
  'person-sit-sleep-se': [[8, 17], [8, 17]],
  'person-sit-sleep-ne': [[8, 17], [8, 17]],
  'person-cheer-se': [[6, 6], [6, 4], [6, 4]],
  'person-cheer-ne': [[6, 6], [6, 4], [6, 4]],
};

const DEFAULT_HEAD: Readonly<Record<Posture, Point>> = { upright: [6, 5], seated: [6, 13], asleep: [8, 17] };

const pick = (list: readonly Point[] | undefined, frame: number): Point | undefined => (list && list.length ? list[frame % list.length] : undefined);

export function headAt(body: string, anim: Anim, view: View, frame: number): Point {
  return pick(ART_HEAD[body], frame) ?? pick(DOC_HEAD[`person-${anim}-${view}`], frame) ?? DEFAULT_HEAD[postureOf(anim)];
}

export function neckAt(body: string, anim: Anim, view: View, frame: number): Point {
  const own = pick(NECK_OVERRIDE[body], frame);
  if (own) return own;
  const [hx, hy] = headAt(body, anim, view, frame);
  return [hx + NECK_OFFSET[0], hy + NECK_OFFSET[1]];
}

/** Where the skirt layer's anchor (12, 19) goes. */
export function hipAt(body: string, frame: number): Point {
  return pick(HIP_OVERRIDE[body], frame) ?? FEET;
}

/** True when the art lists anchors for this body (tests check every registered body has them). */
export function hasArtAnchors(body: string): boolean {
  return ART_HEAD[body] !== undefined;
}
