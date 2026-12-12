import type { Sprite, SpriteSet } from '../format';
import { PEOPLE_ACCESSORIES } from './accessories';
import { PEOPLE_BODIES } from './bodies';
import { PEOPLE_HAIR } from './hair';
import { PEOPLE_OUTFITS } from './outfits';

/**
 * The people library: chibi bodies for every build, animation and view, plus the outfit, hair and
 * accessory layers (docs/CHARACTERS.md, docs/CHIBI.md). Every set uses PERSON_PALETTE.
 */
export const PEOPLE_SETS: readonly SpriteSet[] = [PEOPLE_BODIES, PEOPLE_OUTFITS, PEOPLE_HAIR, PEOPLE_ACCESSORIES];

/** Every people sprite by name, with the set palette attached. */
export const PEOPLE_SPRITES: ReadonlyMap<string, Sprite> = new Map(
  PEOPLE_SETS.flatMap((set) => set.sprites.map((s) => [s.name, { ...s, palette: set.palette }] as const)),
);

export { ANIMS, ANIM_IDS, bodyName, frontName, headAt, hipAt, lowerName, markerAt, neckAt, headMovedAlone, HEAD, NECK, HIP, NECK_OFFSET, HIDDEN_BY_HAIR, FEET, FRAME_W, FRAME_H } from './anchors';
export type { AnimId, AnimMeta, LegFamily, XY } from './anchors';
export { PERSON_PALETTE, PERSON_KEYS } from './palette';
export type { Build, View } from './kit';
