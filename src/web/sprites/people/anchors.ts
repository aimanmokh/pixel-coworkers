/**
 * Per-frame anchor tables for every body sprite in the people library (docs/CHARACTERS.md section 11).
 * This file is the CONTRACT between the art and the runtime composer; the body builders read the
 * same tables to place the head and torso, so a layer drawn at these points is glued by construction.
 *
 *  HEAD[name][frame] = head-box top-left [x, y] in the 24x40 body frame. Hair, headwear, glasses,
 *    beard, face and head accessories (head-layer crop 16x18, anchor (2, 3)) are drawn there:
 *    layerTopLeft = HEAD - (2, 3).
 *  NECK[name][frame] = neck point. Torso layers (crop 24x16, anchor (12, 1)) are drawn there:
 *    layerTopLeft = NECK - (12, 1). Equals HEAD + NECK_OFFSET unless the pose moves the head alone
 *    (nod, bow, chin on hand, head down asleep); those frames are listed in NECK_OVERRIDE.
 *  HIP[name][frame] = where the lower layer's anchor (12, 19) goes (skirt / dress). Default FEET
 *    (12, 39); listed in HIP_OVERRIDE for jumps.
 *  Mirror for sw / nw (the whole composed frame is flipped): HEAD x' = 24 - x - 12 (head box is 12
 *    wide); single-pixel points (NECK, HIP, MARKER, PAIR_POINT) x' = 23 - x. Easiest: compose the
 *    se / ne frame unmirrored, then flip the canvas.
 *  Tall variant (row op, duplicate row 33 twice, drop two top rows): y - 2 for every point above row 33.
 */
import type { Build, View } from './kit';

export type XY = readonly [x: number, y: number];

export const NECK_OFFSET = [6, 10] as const;
export const FEET_ANCHOR: XY = [12, 39];

/** Animation ids. Core anims are drawn for all three builds; the rest exist for `average` only. */
export type AnimId =
  | 'idle'
  | 'walk'
  | 'sit'
  | 'sit-type'
  | 'stand-type'
  | 'read'
  | 'write-board'
  | 'point'
  | 'phone'
  | 'drink'
  | 'eat'
  | 'stretch'
  | 'wave'
  | 'cheer'
  | 'facepalm'
  | 'think'
  | 'carry-box'
  | 'hold-paper'
  | 'raise-hand'
  | 'sit-raise-hand'
  | 'sit-talk'
  | 'sit-sleep'
  | 'pingpong'
  | 'talk'
  | 'nod'
  | 'bow'
  | 'hand-give'
  | 'hand-receive'
  | 'high-five';

export type LegFamily = 'stand' | 'walk' | 'sit';

export interface AnimMeta {
  readonly frames: number;
  readonly fps: number;
  /** Which builds have their own art; others use `average`. */
  readonly builds: 'all' | 'average';
  readonly views: readonly View[];
  /** Which skirt layer goes with the legs (`person-skirt-<family>-<view>`; walk uses frame f % 4). */
  readonly legs: LegFamily;
  /**
   * Where the `-front` layer (if the sprite has one) is drawn: 'torso' = after the torso layers and
   * before the beard/hair (hands on the chest or lap); 'face' = after every head layer (a hand,
   * phone or cup at the face).
   */
  readonly frontZ: 'torso' | 'face';
  /** Face expression the pose implies, if any (the game may override). */
  readonly face?: string;
  /** Plays once and holds the last frame instead of looping. */
  readonly once?: boolean;
}

const BOTH: readonly View[] = ['se', 'ne'];

export const ANIMS: Record<AnimId, AnimMeta> = {
  idle: { frames: 2, fps: 2, builds: 'all', views: BOTH, legs: 'stand', frontZ: 'torso' },
  walk: { frames: 4, fps: 8, builds: 'all', views: BOTH, legs: 'walk', frontZ: 'torso' },
  sit: { frames: 2, fps: 2, builds: 'all', views: BOTH, legs: 'sit', frontZ: 'torso' },
  'sit-type': { frames: 2, fps: 6, builds: 'all', views: BOTH, legs: 'sit', frontZ: 'torso', face: 'focused' },
  'stand-type': { frames: 2, fps: 6, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso', face: 'focused' },
  read: { frames: 2, fps: 3, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso' },
  'write-board': { frames: 3, fps: 4, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso' },
  point: { frames: 2, fps: 3, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso' },
  phone: { frames: 2, fps: 3, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'face', face: 'talking' },
  drink: { frames: 3, fps: 4, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'face' },
  eat: { frames: 3, fps: 4, builds: 'average', views: BOTH, legs: 'sit', frontZ: 'face' },
  stretch: { frames: 3, fps: 3, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso', face: 'happy' },
  wave: { frames: 2, fps: 4, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso', face: 'happy' },
  cheer: { frames: 3, fps: 6, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso', face: 'happy' },
  facepalm: { frames: 2, fps: 3, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'face', face: 'frustrated' },
  think: { frames: 2, fps: 2, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'face', face: 'thinking' },
  'carry-box': { frames: 4, fps: 8, builds: 'average', views: BOTH, legs: 'walk', frontZ: 'torso' },
  'hold-paper': { frames: 2, fps: 2, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso' },
  'raise-hand': { frames: 2, fps: 4, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso', face: 'worried' },
  'sit-raise-hand': { frames: 2, fps: 4, builds: 'average', views: BOTH, legs: 'sit', frontZ: 'torso', face: 'worried' },
  'sit-talk': { frames: 2, fps: 3, builds: 'average', views: BOTH, legs: 'sit', frontZ: 'torso', face: 'talking' },
  'sit-sleep': { frames: 2, fps: 1, builds: 'average', views: BOTH, legs: 'sit', frontZ: 'torso', face: 'asleep' },
  pingpong: { frames: 3, fps: 6, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso', face: 'focused' },
  talk: { frames: 2, fps: 3, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso', face: 'talking' },
  nod: { frames: 2, fps: 2, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso' },
  bow: { frames: 2, fps: 2, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso', once: true },
  'hand-give': { frames: 3, fps: 4, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso', once: true },
  'hand-receive': { frames: 3, fps: 4, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso', once: true },
  'high-five': { frames: 3, fps: 6, builds: 'average', views: BOTH, legs: 'stand', frontZ: 'torso', face: 'happy', once: true },
};

/** Body sprite name for a build / anim / view (falls back to `average` for the rarer poses). */
export function bodyName(build: Build, anim: AnimId, view: View): string {
  const b = ANIMS[anim].builds === 'all' ? build : 'average';
  return `person-${b}-${anim}-${view}`;
}
export const frontName = (body: string): string => `${body}-front`;

/**
 * Lower (skirt / dress) layer for a body: crop 24x20, anchor (12, 19), drawn at hipAt(). One per
 * leg family, build and view. The walk layer has 4 frames (use the body frame % 4; frames 1 and 3
 * are 1 px higher like the body); stand and sit have one frame.
 */
export function lowerName(build: Build, anim: AnimId, view: View): string {
  const b = ANIMS[anim].builds === 'all' ? build : 'average';
  return `person-skirt-${ANIMS[anim].legs}-${b}-${view}`;
}

type Table = Record<string, readonly XY[]>;

/** Head-box top-left per body sprite, per frame. */
export const HEAD: Table = {
  // core, all builds (same head and neck for every build)
  'person-slim-idle-se': [[6, 5], [6, 6]],
  'person-slim-idle-ne': [[6, 5], [6, 6]],
  'person-average-idle-se': [[6, 5], [6, 6]],
  'person-average-idle-ne': [[6, 5], [6, 6]],
  'person-broad-idle-se': [[6, 5], [6, 6]],
  'person-broad-idle-ne': [[6, 5], [6, 6]],
  'person-slim-walk-se': [[6, 5], [6, 4], [6, 5], [6, 4]],
  'person-slim-walk-ne': [[6, 5], [6, 4], [6, 5], [6, 4]],
  'person-average-walk-se': [[6, 5], [6, 4], [6, 5], [6, 4]],
  'person-average-walk-ne': [[6, 5], [6, 4], [6, 5], [6, 4]],
  'person-broad-walk-se': [[6, 5], [6, 4], [6, 5], [6, 4]],
  'person-broad-walk-ne': [[6, 5], [6, 4], [6, 5], [6, 4]],
  'person-slim-sit-se': [[6, 13], [6, 14]],
  'person-slim-sit-ne': [[6, 13], [6, 14]],
  'person-average-sit-se': [[6, 13], [6, 14]],
  'person-average-sit-ne': [[6, 13], [6, 14]],
  'person-broad-sit-se': [[6, 13], [6, 14]],
  'person-broad-sit-ne': [[6, 13], [6, 14]],
  'person-slim-sit-type-se': [[6, 13], [6, 13]],
  'person-slim-sit-type-ne': [[6, 13], [6, 13]],
  'person-average-sit-type-se': [[6, 13], [6, 13]],
  'person-average-sit-type-ne': [[6, 13], [6, 13]],
  'person-broad-sit-type-se': [[6, 13], [6, 13]],
  'person-broad-sit-type-ne': [[6, 13], [6, 13]],
  // average build only (other builds use these)
  'person-average-stand-type-se': [[6, 5], [6, 5]],
  'person-average-stand-type-ne': [[6, 5], [6, 5]],
  'person-average-read-se': [[6, 5], [6, 5]],
  'person-average-read-ne': [[6, 5], [6, 5]],
  'person-average-write-board-se': [[6, 5], [6, 5], [6, 5]],
  'person-average-write-board-ne': [[6, 5], [6, 5], [6, 5]],
  'person-average-point-se': [[6, 5], [6, 5]],
  'person-average-point-ne': [[6, 5], [6, 5]],
  'person-average-phone-se': [[6, 5], [6, 5]],
  'person-average-phone-ne': [[6, 5], [6, 5]],
  'person-average-drink-se': [[6, 5], [6, 5], [6, 5]],
  'person-average-drink-ne': [[6, 5], [6, 5], [6, 5]],
  'person-average-eat-se': [[6, 13], [6, 13], [6, 13]],
  'person-average-eat-ne': [[6, 13], [6, 13], [6, 13]],
  'person-average-stretch-se': [[6, 5], [6, 4], [6, 4]],
  'person-average-stretch-ne': [[6, 5], [6, 4], [6, 4]],
  'person-average-wave-se': [[6, 5], [6, 5]],
  'person-average-wave-ne': [[6, 5], [6, 5]],
  'person-average-cheer-se': [[6, 6], [6, 3], [6, 5]],
  'person-average-cheer-ne': [[6, 6], [6, 3], [6, 5]],
  'person-average-facepalm-se': [[6, 5], [6, 6]],
  'person-average-facepalm-ne': [[6, 5], [6, 6]],
  'person-average-think-se': [[6, 5], [6, 5]],
  'person-average-think-ne': [[6, 5], [6, 5]],
  'person-average-carry-box-se': [[6, 5], [6, 4], [6, 5], [6, 4]],
  'person-average-carry-box-ne': [[6, 5], [6, 4], [6, 5], [6, 4]],
  'person-average-hold-paper-se': [[6, 5], [6, 5]],
  'person-average-hold-paper-ne': [[6, 5], [6, 5]],
  'person-average-raise-hand-se': [[6, 5], [6, 5]],
  'person-average-raise-hand-ne': [[6, 5], [6, 5]],
  'person-average-sit-raise-hand-se': [[6, 13], [6, 13]],
  'person-average-sit-raise-hand-ne': [[6, 13], [6, 13]],
  'person-average-sit-talk-se': [[6, 13], [6, 13]],
  'person-average-sit-talk-ne': [[6, 13], [6, 13]],
  'person-average-sit-sleep-se': [[8, 17], [8, 17]],
  'person-average-sit-sleep-ne': [[8, 17], [8, 17]],
  'person-average-pingpong-se': [[6, 6], [6, 6], [6, 6]],
  'person-average-pingpong-ne': [[6, 6], [6, 6], [6, 6]],
  'person-average-talk-se': [[6, 5], [6, 5]],
  'person-average-talk-ne': [[6, 5], [6, 5]],
  'person-average-nod-se': [[6, 5], [6, 6]],
  'person-average-nod-ne': [[6, 5], [6, 6]],
  'person-average-bow-se': [[6, 5], [8, 9]],
  'person-average-bow-ne': [[6, 5], [8, 9]],
  'person-average-hand-give-se': [[6, 5], [6, 5], [6, 5]],
  'person-average-hand-give-ne': [[6, 5], [6, 5], [6, 5]],
  'person-average-hand-receive-se': [[6, 5], [6, 5], [6, 5]],
  'person-average-hand-receive-ne': [[6, 5], [6, 5], [6, 5]],
  'person-average-high-five-se': [[6, 5], [6, 5], [6, 5]],
  'person-average-high-five-ne': [[6, 5], [6, 5], [6, 5]],
};

/** Frames whose neck is NOT head + NECK_OFFSET. */
export const NECK_OVERRIDE: Table = {
  'person-average-facepalm-se': [[12, 15], [12, 15]], // head drops into the hand, shoulders stay
  'person-average-facepalm-ne': [[12, 15], [12, 15]],
  'person-average-nod-se': [[12, 15], [12, 15]], // the nod is the head alone
  'person-average-nod-ne': [[12, 15], [12, 15]],
  'person-average-bow-se': [[12, 15], [13, 17]], // head leads the bow (head (8, 9), shoulders (13, 17))
  'person-average-bow-ne': [[12, 15], [13, 17]],
  'person-average-sit-sleep-se': [[12, 23], [12, 24]], // head down on the folded arms, shoulders breathe
  'person-average-sit-sleep-ne': [[12, 23], [12, 24]],
};

/** Frames whose lower layer (skirt) is not at FEET_ANCHOR. */
export const HIP_OVERRIDE: Table = {
  'person-average-cheer-se': [[12, 40], [12, 37], [12, 39]], // squat 1 px down, jump 2 px up
  'person-average-cheer-ne': [[12, 40], [12, 37], [12, 39]],
  'person-average-stretch-se': [[12, 39], [12, 38], [12, 38]], // up on the toes
  'person-average-stretch-ne': [[12, 39], [12, 38], [12, 38]],
  'person-average-pingpong-se': [[12, 40], [12, 40], [12, 40]], // ready crouch
  'person-average-pingpong-ne': [[12, 40], [12, 40], [12, 40]],
};

export function headAt(name: string, frame: number): XY {
  const t = HEAD[name];
  if (!t) throw new Error(`people anchors: no HEAD entry for ${name}`);
  const p = t[frame];
  if (!p) throw new Error(`people anchors: ${name} has no frame ${frame}`);
  return p;
}

export function neckAt(name: string, frame: number): XY {
  const o = NECK_OVERRIDE[name]?.[frame];
  if (o) return o;
  const [x, y] = headAt(name, frame);
  return [x + NECK_OFFSET[0], y + NECK_OFFSET[1]];
}

export function hipAt(name: string, frame: number): XY {
  return HIP_OVERRIDE[name]?.[frame] ?? FEET_ANCHOR;
}

/**
 * Where the game draws the amber "needs you" marker: the top pixel of the raised palm per frame
 * (put the marker's bottom 2 px above it). Mirror x' = 23 - x.
 */
export const MARKER: Table = {
  'person-average-raise-hand-se': [[18, 1], [19, 1]],
  'person-average-raise-hand-ne': [[19, 1], [20, 1]],
  'person-average-sit-raise-hand-se': [[18, 9], [19, 9]],
  'person-average-sit-raise-hand-ne': [[19, 9], [20, 9]],
};

/**
 * Pair meeting points (see poses-pair.ts): the pixel where the two hands meet, unmirrored, for the
 * se and the ne partner. Arrangement A (se on (x, y), ne mirrored on (x + 1, y)) uses these; in
 * arrangement B (se mirrored on (x, y), ne on (x, y + 1)) mirror both (x' = 23 - x).
 */
export const PAIR_POINT = {
  handover: { se: [20, 28], ne: [19, 20] },
  highFive: { se: [20, 12], ne: [19, 4] },
} as const satisfies Record<string, Record<View, XY>>;

/** Head layers that are hidden by some hair styles in a view (composer rule). */
export const HIDDEN_BY_HAIR: Readonly<Record<string, readonly string[]>> = {
  // the glasses' temple arm sits on the ear; scarves and long hair cover the ear from behind
  'person-acc-glasses-ne': ['tudung', 'long', 'bob', 'curly'],
};
