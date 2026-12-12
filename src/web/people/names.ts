import { ANIMS, lowerName, type AnimId } from '../sprites/people/anchors';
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
 *  - skirt      person-skirt-<stand|walk|sit>-<build>-<view> (lowerName), 24x20, anchor (12, 19)
 *               placed at hipAt(body, frame); walk frame = f % 4.
 *  - torso      person-top-<tee|shirt|hoodie|blazer>-<view>, person-acc-lanyard-<view>,
 *               person-acc-tie-se, person-acc-pen-se. 24x16, anchor (12, 1) = neck point.
 *  - head       person-hair-<style>-<view>, person-acc-<glasses|beard|headphones|cap|pencil>-<view>.
 *               16x18, anchor (2, 3) = head-box top-left.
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
  skirt(legs: LegFamily, build: Build, anim: string, view: View): string | null;
  outfit(outfit: Outfit, view: View): string;
  hair(hair: Hair, view: View): string;
  /** Head or torso accessory / role cue; null when the view has none. */
  extra(extra: Extra, view: View): string | null;
}

const top = (o: Outfit): Outfit => (o === 'dress' || o === 'skirt' ? 'tee' : o);
const PROTO_SE_ONLY: ReadonlySet<Extra> = new Set(['tie', 'pen', 'pencil']);
const PROTO_CUES: ReadonlySet<Extra> = new Set(['tie', 'pen', 'pencil']);
const PERSON_SE_ONLY: ReadonlySet<Extra> = new Set(['tie', 'pen']);
const isAnimId = (a: string): a is AnimId => a in ANIMS;

export const PROTO_NAMING: Naming = {
  id: 'proto',
  outfit: (o, view) => `proto-outfit-${top(o)}-${view}`,
  hair: (h, view) => `proto-hair-${h}-${view}`,
  extra: (e, view) => (PROTO_SE_ONLY.has(e) && view !== 'se' ? null : `proto-${PROTO_CUES.has(e) ? 'cue' : 'acc'}-${e}-${view}`),
  body: (anim, build, view) => (anim === 'idle' ? [`proto-body-${build}-${view}`, `proto-body-average-${view}`] : []),
  front: () => null,
  skirt: (legs) => (legs === 'sit' ? null : 'proto-outfit-skirt'),
};

export const PERSON_NAMING: Naming = {
  id: 'person',
  outfit: (o, view) => `person-top-${top(o)}-${view}`,
  hair: (h, view) => `person-hair-${h}-${view}`,
  extra: (e, view) => (PERSON_SE_ONLY.has(e) && view !== 'se' ? null : `person-acc-${e}-${view}`),
  body: (anim, build, view) => [`person-${build}-${anim}-${view}`, `person-average-${anim}-${view}`],
  front: (body) => `${body}-front`,
  skirt: (_legs, build, anim, view) => (isAnimId(anim) ? lowerName(build, anim, view) : null),
};

/** Hair styles drawn after the prototype; until the art exists they fall back to the nearest style. */
export const HAIR_FALLBACK: Partial<Record<Hair, Hair>> = { ponytail: 'long', swept: 'short' };

/** Production once its core body and its layers are registered (a half-landed set would draw bald, plain people), else the prototype. */
export function activeNaming(has: (name: string) => boolean): Naming {
  return has('person-average-idle-se') && has('person-hair-short-se') && has('person-top-shirt-se') ? PERSON_NAMING : PROTO_NAMING;
}
