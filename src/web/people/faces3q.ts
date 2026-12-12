import type { Face } from '../../core/mood';

/**
 * Faces at 3/4 (docs/CHARACTERS.md section 10), code-drawn so expressions stay live.
 * Coordinates are head-layer coordinates: the 16x18 crop whose head box starts at (2, 3).
 * Eyes at x 8 and 11 on rows 7-8, brows on row 6, mouth on row 10 at x 9-10, cheeks on row 9.
 * `features` show only in the se view; `marks` (sweat drop, anger mark) sit outside the face
 * and show from both views, because at 1x they carry the meaning.
 */

export type FaceKey = 'O' | 's' | 'w' | 'u' | 'D' | 'E' | 'v';
export type FacePixel = readonly [x: number, y: number, key: FaceKey];
export type Expression = Face | 'asleep' | 'talking';

export interface FaceDrawing {
  readonly features: readonly FacePixel[];
  readonly marks: readonly FacePixel[];
}

/** Fixed colours (furni palette ink, mouth, blush, sweat, anger); `s` is the person's skin shade. */
export const FACE_COLOURS: Readonly<Record<Exclude<FaceKey, 's'>, string>> = {
  O: '#2a2233',
  w: '#b23a3a',
  u: '#ff9b8a',
  D: '#a9d8ff',
  E: '#5ea8f0',
  v: '#e8584f',
};

const EYES: readonly FacePixel[] = [[8, 7, 'O'], [8, 8, 'O'], [11, 7, 'O'], [11, 8, 'O']];
const BLINK: readonly FacePixel[] = [[8, 8, 'O'], [11, 8, 'O']];
const SWEAT: readonly FacePixel[] = [[14, 5, 'D'], [14, 6, 'E']];
const ANGER: readonly FacePixel[] = [[13, 3, 'v'], [14, 4, 'v'], [13, 4, 'w']];
const SOFT_MOUTH: readonly FacePixel[] = [[9, 10, 's'], [10, 10, 's']];
const OPEN_MOUTH: readonly FacePixel[] = [[9, 10, 'O'], [10, 10, 'O'], [9, 11, 'w'], [10, 11, 'w']];

const eyes = (blink: boolean): readonly FacePixel[] => (blink ? BLINK : EYES);

function features(face: Expression, blink: boolean, talkFrame: number): readonly FacePixel[] {
  switch (face) {
    case 'focused':
      return [[7, 6, 'O'], [8, 6, 'O'], [11, 6, 'O'], [12, 6, 'O'], [8, 8, 'O'], [11, 8, 'O'], [9, 10, 'O'], [10, 10, 'O']];
    case 'thinking':
      return [[9, 7, 'O'], [12, 7, 'O'], [11, 5, 'O'], [12, 5, 'O'], [8, 6, 'O'], [11, 10, 'O']];
    case 'happy':
      return [[7, 8, 'O'], [8, 7, 'O'], [9, 8, 'O'], [10, 8, 'O'], [11, 7, 'O'], [12, 8, 'O'], [9, 10, 'O'], [10, 10, 'O'], [9, 11, 'w'], [10, 11, 'O'], [7, 9, 'u'], [12, 9, 'u']];
    case 'worried':
      return [...eyes(blink), [8, 5, 'O'], [7, 6, 'O'], [11, 5, 'O'], [12, 6, 'O'], [9, 10, 'O'], [10, 11, 'O']];
    case 'frustrated':
      return [[7, 6, 'O'], [8, 7, 'O'], [12, 6, 'O'], [11, 7, 'O'], [8, 8, 'O'], [11, 8, 'O'], [9, 10, 'O'], [10, 10, 'O'], [8, 11, 'O'], [11, 11, 'O']];
    case 'surprised':
      return [...(blink ? BLINK : [...EYES, [8, 6, 'O'] as const, [11, 6, 'O'] as const]), [8, 5, 'O'], [11, 5, 'O'], [9, 10, 'O'], [10, 10, 'O'], [9, 11, 'O'], [10, 11, 'O']];
    case 'tired':
      return [[8, 7, 's'], [11, 7, 's'], [8, 8, 'O'], [11, 8, 'O'], [8, 9, 's'], [11, 9, 's'], [9, 10, 'O'], [10, 10, 'O']];
    case 'yawn':
      return [[7, 8, 'O'], [8, 8, 'O'], [11, 8, 'O'], [12, 8, 'O'], [9, 9, 'O'], [10, 9, 'O'], [9, 10, 'w'], [10, 10, 'w'], [9, 11, 'O'], [10, 11, 'O']];
    case 'asleep':
      return [[7, 8, 'O'], [8, 8, 'O'], [11, 8, 'O'], [12, 8, 'O'], [10, 10, 'O']];
    case 'talking':
      return [...eyes(blink), ...(talkFrame % 2 ? OPEN_MOUTH : SOFT_MOUTH)];
    default:
      return [...eyes(blink), ...SOFT_MOUTH];
  }
}

/** Talking takes over calm faces only; a worried or frustrated face keeps its meaning. */
const TALK_OVER: ReadonlySet<Expression> = new Set(['neutral', 'focused', 'thinking', 'tired']);

export function face3q(face: Expression, blink: boolean, talking = false, talkFrame = 0): FaceDrawing {
  const shown: Expression = talking && TALK_OVER.has(face) ? 'talking' : face;
  return {
    features: features(shown, blink, talkFrame),
    marks: shown === 'worried' ? SWEAT : shown === 'frustrated' ? ANGER : [],
  };
}
