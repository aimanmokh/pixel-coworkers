import type { Build, Extra, Hair, Outfit } from './look';

/**
 * Sprite names for every layer, in one place, so switching from the M2 prototype
 * (src/web/sprites/char-proto.ts, prefix "proto-") to the M3 production sets
 * (src/web/sprites/people/*.ts, prefix "person-") is this file only.
 *
 * Production contract (src/web/sprites/people/anchors.ts is the art side of it):
 *  - body       person-<build>-<anim>-<view>, 24x40, anchor (12, 39); rarer anims exist for
 *               `average` only (other builds fall back to it). <anim> = AnimId.
 *  - front      <body>-front: arm / hand / prop pixels in front of the torso, same frames, redrawn
 *               after the torso layers or after the head layers (ANIMS[anim].frontZ).
 *  - skirt      person-skirt-<stand|walk|sit>-<view> (ANIMS[anim].legs), 24x20, anchor (12, 19)
 *               placed at HIP_OVERRIDE[body][frame] or the feet (12, 39); walk frame = f % 4.
 *  - torso      person-outfit-<tee|shirt|hoodie|blazer>-<view>, person-acc-lanyard-<view>,
 *               person-cue-tie-se, person-cue-pen-se. 24x16, anchor (12, 1) = neck point.
 *  - head       person-hair-<style>-<view>, person-acc-<glasses|beard|headphones|cap>-<view>,
 *               person-cue-pencil-se. 16x18, anchor (2, 3) = head-box top-left.
 *  - anchors    HEAD / NECK_OVERRIDE / HIP_OVERRIDE keyed by the full body sprite name.
 * A missing layer is simply not drawn; a missing body falls back (poses.ts).
 */

export type View = 'se' | 'ne';

export type LegFamily = 'stand' | 'walk' | 'sit';

export interface Naming {
  readonly id: 'proto' | 'person';
  /** Body candidates for one animation, most specific first. */
  body(anim: string, build: Build, view: View): readonly string[];
  /** Layer redrawn in front of the torso / face, if the art has one. */
  front(body: string): string | null;
  skirt(legs: LegFamily, view: View): string | null;
  outfit(outfit: Outfit, view: View): string;
  hair(hair: Hair, view: View): string;
  /** Head or torso accessory / role cue; null when the view has none. */
  extra(extra: Extra, view: View): string | null;
}

const SE_ONLY: ReadonlySet<Extra> = new Set(['tie', 'pen', 'pencil']);
const CUES: ReadonlySet<Extra> = new Set(['tie', 'pen', 'pencil']);

function scheme(prefix: 'proto' | 'person'): Pick<Naming, 'outfit' | 'hair' | 'extra'> {
  return {
    outfit: (o, view) => `${prefix}-outfit-${o === 'dress' || o === 'skirt' ? 'tee' : o}-${view}`,
    hair: (h, view) => `${prefix}-hair-${h}-${view}`,
    extra: (e, view) => (SE_ONLY.has(e) && view !== 'se' ? null : `${prefix}-${CUES.has(e) ? 'cue' : 'acc'}-${e}-${view}`),
  };
}

export const PROTO_NAMING: Naming = {
  id: 'proto',
  ...scheme('proto'),
  body: (anim, build, view) => (anim === 'idle' ? [`proto-body-${build}-${view}`, `proto-body-average-${view}`] : []),
  front: () => null,
  skirt: (legs) => (legs === 'sit' ? null : 'proto-outfit-skirt'),
};

export const PERSON_NAMING: Naming = {
  id: 'person',
  ...scheme('person'),
  body: (anim, build, view) => [`person-${build}-${anim}-${view}`, `person-average-${anim}-${view}`],
  front: (body) => `${body}-front`,
  skirt: (legs, view) => `person-skirt-${legs}-${view}`,
};

/** Hair styles drawn after the prototype; until the art exists they fall back to the nearest style. */
export const HAIR_FALLBACK: Partial<Record<Hair, Hair>> = { ponytail: 'long', quiff: 'short' };

/** Production once its core body and its layers are registered (a half-landed set would draw bald, plain people), else the prototype. */
export function activeNaming(has: (name: string) => boolean): Naming {
  return has('person-average-idle-se') && has('person-hair-short-se') && has('person-outfit-shirt-se') ? PERSON_NAMING : PROTO_NAMING;
}
