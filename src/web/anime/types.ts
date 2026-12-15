/**
 * The anime people: each one is a small model that can face any angle, drawn as whole pixels.
 * This file is the contract between the drawing (how a state looks) and the behaviour (which
 * state a person is in right now). Angles are screen-ground degrees: 0 faces the viewer, 90 the
 * right of the screen, 180 away, 270 the left.
 */

import type { HairId } from './hair/registry';
import type { TopId } from './outfits/tops';
import type { AnimeOutfit } from './outfits/outfit';
import type { Beard } from './hair/style';

export type AnimeSex = 'm' | 'f';
/** Every style in the hair registry (hair/registry.ts): adding one there adds it here. */
export type AnimeHair = HairId;
export type AnimeSkin = 'fair' | 'tan' | 'brown' | 'deep';
export type AnimeLegs = 'trousers' | 'skirt' | 'long-skirt';
/** Light to dark. */
export type Ramp3 = readonly [light: string, mid: string, dark: string];
export type Ramp4 = readonly [shine: string, base: string, shade: string, deep: string];

export interface AnimeLook {
  /** Cache key: equal keys draw equal people. */
  readonly key: string;
  readonly sex: AnimeSex;
  readonly skin: AnimeSkin;
  readonly iris: string;
  readonly hair: AnimeHair;
  /** Hair, or the scarf for a tudung. */
  readonly hairColours: Ramp4;
  readonly top: Ramp3;
  readonly longSleeves: boolean;
  readonly bottoms: Ramp3;
  readonly legs: AnimeLegs;
  readonly shoes: readonly [light: string, dark: string];
  readonly extras: readonly AnimeExtra[];
  /** Tie, cap and headphones; the tie's coral when left out. */
  readonly accent?: string;
  /** Lanyard strap; blue when left out. */
  readonly strap?: string;
  /** Varies the fringe and locks between people with the same hairstyle; 0 is the drawn original. */
  readonly seed?: number;
  /** What they have on; left out, the plain clothes above, as the approved six wear them. */
  readonly outfit?: AnimeOutfit;
  /** The top they have on, for showing what is picked; the drawing goes by the fields above. */
  readonly wears?: TopId;
  /** The shape of the glasses; round when left out. */
  readonly glasses?: 'round' | 'square';
  /** The cut of the beard; short when left out. */
  readonly beard?: Beard;
  /** The edge of a scarf in a second colour. */
  readonly trim?: string;
  /** A small clip in the fringe. */
  readonly clip?: Ramp3;
  /** Cap and headset in their own colours; from the accent when left out. */
  readonly capColours?: Ramp4;
  readonly headsetColours?: readonly [light: string, dark: string];
  /** The planner's pencil behind the ear, or the reviewer's red pen on the chest. */
  readonly tool?: 'pencil' | 'pen';
}
export type AnimeExtra = 'tie' | 'lanyard' | 'collar' | 'hood' | 'glasses' | 'beard' | 'headphones' | 'cap' | 'bow';

export type AnimeMood =
  | 'happy' | 'laugh' | 'excited' | 'wink' | 'shy' | 'love' | 'surprised' | 'think' | 'worried' | 'sad' | 'angry'
  | 'sleepy' | 'sleep' | 'no' | 'yes' | 'huh';
export type AnimeMouth = 'closed' | 'half' | 'open';

export type AnimePose =
  | 'stand' | 'sit' | 'type' | 'sit-type' | 'hand' | 'sit-hand' | 'cheer' | 'phone' | 'sit-phone' | 'drink' | 'sit-drink'
  | 'eat' | 'sit-eat' | 'read' | 'sit-read' | 'carry' | 'hold-paper' | 'point' | 'write-board' | 'give' | 'bow' | 'stretch'
  | 'facepalm' | 'sit-facepalm' | 'think-chin' | 'sit-think' | 'pingpong' | 'pet';

/** Everything about how a person looks at one instant. */
export interface AnimeState {
  /** Which way the body faces, in degrees; the drawing rounds it to its own step. */
  readonly body: number;
  /** The head relative to the body, -85 (over the right shoulder of the screen-left side) to 85. */
  readonly turn: number;
  /** Where the eyes go before the head follows: -1 left on screen, 1 right, 0 straight; null leaves it to the angle. */
  readonly glance: -1 | 0 | 1 | null;
  readonly blink: boolean;
  readonly mood: AnimeMood | null;
  readonly mouth: AnimeMouth;
  readonly pose: AnimePose;
  /** Progress through a two-step walk, 0 to 1; null when not walking. */
  readonly phase: number | null;
  /** Counter for two- and four-frame arm loops (typing, waving). */
  readonly tick: number;
  /** Head down by this many pixels (-1 to 2). */
  readonly nod: number;
  /** Head lean, -1 to 1. */
  readonly tilt: number;
  /** Hair ends trailing behind a movement, -3 to 3 whole pixels (motion/); like the rest below, 0 when left out. Positive is screen right. */
  readonly hairSway?: number;
  /** Hair ends thrown up by a landing, 0 or 1. */
  readonly hairLift?: number;
  /** Skirt hem and the loose end of a scarf, -3 to 3. */
  readonly clothSway?: number;
  /** Tie and lanyard, -2 to 2. */
  readonly dangle?: number;
  /** Upper body into a start, against a stop, -1 to 1. */
  readonly lean?: number;
  /** Upper body down on landing or sitting, 0 or 1. */
  readonly dip?: number;
}

export const ANIME_STILL: AnimeState = {
  body: 45, turn: 0, glance: null, blink: false, mood: null, mouth: 'closed', pose: 'stand', phase: null, tick: 0, nod: 0, tilt: 0,
};

/** Frame size in pixels, and the point between the feet inside it (lands on the floor position). */
export const ANIME_W = 26;
export const ANIME_H = 36;
export const ANIME_FEET = { x: 12, y: 33 } as const;
