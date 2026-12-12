import { ANIMS, lowerName, type AnimId } from '../sprites/people/anchors';
import type { Build, Extra, Hair, Outfit } from './look';

/**
 * Sprite names for every layer, in one place (the art side is src/web/sprites/people/):
 *  - body       person-<build>-<anim>-<view>, 24x32, anchor (12, 31); every build has every anim.
 *  - front      <body>-front: arm / hand / prop pixels in front of the torso, same frames, redrawn
 *               after the torso layers or after the head layers (ANIMS[anim].frontZ).
 *  - skirt      person-skirt-<stand|walk|sit>-<build>-<view> (lowerName), crop 16x8, anchor (8, 2),
 *               placed at hipAt(body, frame).
 *  - torso      person-top-<tee|shirt|hoodie|blazer>-<view>, person-acc-lanyard-<view>,
 *               person-acc-tie-se, person-acc-pen-se. Crop 16x10, anchor (8, 2) = neck point.
 *  - head       person-hair-<style>-<view>, person-acc-<glasses|beard|headphones|cap|pencil>-<view>.
 *               Crop 18x18, anchor (2, 3) = head-box top-left.
 * A missing layer is simply not drawn; a missing body falls back (poses.ts).
 */

export type View = 'se' | 'ne';

export type LegFamily = 'stand' | 'walk' | 'sit';

export interface Naming {
  /** Body candidates for one animation, most specific first. */
  body(anim: string, build: Build, view: View): readonly string[];
  /** Layer redrawn in front of the torso / face, if the art has one. */
  front(body: string): string | null;
  skirt(legs: LegFamily, build: Build, anim: string, view: View): string | null;
  outfit(outfit: Outfit, view: View): string;
  hair(hair: Hair, view: View): string;
  /** Head or torso accessory / role cue; null when the view has none. */
  extra(extra: Extra, view: View): string | null;
}

const top = (o: Outfit): Outfit => (o === 'dress' || o === 'skirt' ? 'tee' : o);
const SE_ONLY: ReadonlySet<Extra> = new Set(['tie', 'pen']);
const isAnimId = (a: string): a is AnimId => a in ANIMS;

export const PERSON_NAMING: Naming = {
  outfit: (o, view) => `person-top-${top(o)}-${view}`,
  hair: (h, view) => `person-hair-${h}-${view}`,
  extra: (e, view) => (SE_ONLY.has(e) && view !== 'se' ? null : `person-acc-${e}-${view}`),
  body: (anim, build, view) => [`person-${build}-${anim}-${view}`, `person-average-${anim}-${view}`],
  front: (body) => `${body}-front`,
  skirt: (_legs, build, anim, view) => (isAnimId(anim) ? lowerName(build, anim, view) : null),
};
