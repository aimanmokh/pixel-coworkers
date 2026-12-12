import type { Sprite, SpriteSet } from '../format';
import { PEOPLE_ACCESSORIES } from './accessories';
import { PEOPLE_BODIES_CORE } from './bodies-core';
import { PEOPLE_BODIES_SIT } from './bodies-sit';
import { PEOPLE_HAIR } from './hair';
import { PEOPLE_OUTFITS } from './outfits';
import { PEOPLE_POSES_GESTURE } from './poses-gesture';
import { PEOPLE_POSES_PAIR } from './poses-pair';
import { PEOPLE_POSES_PROPS } from './poses-props';
import { PEOPLE_POSES_SIT } from './poses-sit';

/**
 * The production people library (M3). Every set uses PERSON_PALETTE. Not registered in
 * ../index.ts yet: the runtime composer owns that switch.
 */
export const PEOPLE_SETS: readonly SpriteSet[] = [
  PEOPLE_BODIES_CORE,
  PEOPLE_BODIES_SIT,
  PEOPLE_POSES_GESTURE,
  PEOPLE_POSES_PROPS,
  PEOPLE_POSES_SIT,
  PEOPLE_POSES_PAIR,
  PEOPLE_OUTFITS,
  PEOPLE_HAIR,
  PEOPLE_ACCESSORIES,
];

/** Every people sprite by name, with the set palette attached. */
export const PEOPLE_SPRITES: ReadonlyMap<string, Sprite> = new Map(
  PEOPLE_SETS.flatMap((set) => set.sprites.map((s) => [s.name, { ...s, palette: set.palette }] as const)),
);

export { ANIMS, bodyName, frontName, headAt, hipAt, lowerName, neckAt, HEAD, NECK_OFFSET, NECK_OVERRIDE, HIP_OVERRIDE, MARKER, PAIR_POINT, HIDDEN_BY_HAIR, FEET_ANCHOR } from './anchors';
export type { AnimId, AnimMeta, LegFamily, XY } from './anchors';
export { PERSON_PALETTE, PERSON_KEYS } from './palette';
export type { Build, View } from './kit';
