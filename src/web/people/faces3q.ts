import type { Face } from '../../core/mood';

/**
 * Chibi faces at 3/4 (docs/CHIBI.md section 4), code-drawn so expressions stay live.
 * Coordinates are head-layer coordinates: the 18x18 crop whose 14x12 head box starts at (2, 3).
 * Eyes are 2x3 with a white glint top-left at x 8-9 and 12-13, rows 8-10; brows sit on row 7 (over
 * the fringe), the blush on row 11 (x 6-7 and 14), the 2 px mouth at (10-11, 12), centred. Calm faces blush.
 * `features` show only in the se view; `marks` (sweat drop, anger mark) sit outside the face and
 * show from both views, because at 1x they carry the meaning.
 */

export type FaceKey = 'O' | 's' | 'w' | 'u' | 'D' | 'E' | 'v' | 'W' | 'o';
export type FacePixel = readonly [x: number, y: number, key: FaceKey];
export type Expression = Face | 'asleep' | 'talking';

export interface FaceDrawing {
  readonly features: readonly FacePixel[];
  readonly marks: readonly FacePixel[];
}

/** Fixed colours (furni palette ink, glint, soft line, mouth, blush, sweat, anger); `s` is the person's skin shade. */
export const FACE_COLOURS: Readonly<Record<Exclude<FaceKey, 's'>, string>> = {
  O: '#2a2233',
  W: '#ffffff',
  o: '#5a4a63',
  w: '#b23a3a',
  u: '#ff9b8a',
  D: '#a9d8ff',
  E: '#5ea8f0',
  v: '#e8584f',
};

type Px = readonly FacePixel[];

const eye = (x: number): Px => [[x, 8, 'W'], [x + 1, 8, 'O'], [x, 9, 'O'], [x + 1, 9, 'O'], [x, 10, 'O'], [x + 1, 10, 'O']];
const EYES: Px = [...eye(8), ...eye(12)];
const CLOSED: Px = [[8, 10, 'O'], [9, 10, 'O'], [12, 10, 'O'], [13, 10, 'O']];
const BLUSH: Px = [[6, 11, 'u'], [7, 11, 'u'], [14, 11, 'u']];
/** Mouths are 2 px wide and centred between the eyes (x 10-11), so expressions read at 1x. */
const SMILE: Px = [[10, 12, 'w'], [11, 12, 'w']];
/** Half-open, heavy-lidded eyes: a lid line over a low pupil (tired), unlike the closed lines of sleep. */
const HEAVY: Px = [[8, 9, 'O'], [9, 9, 'O'], [12, 9, 'O'], [13, 9, 'O'], [9, 10, 'O'], [13, 10, 'O']];
const OPEN: Px = [[10, 12, 'O'], [11, 12, 'O'], [10, 13, 'w'], [11, 13, 'O']];
const SWEAT: Px = [[17, 6, 'D'], [17, 7, 'D'], [16, 7, 'E'], [17, 8, 'E'], [16, 8, 'E']];
const ANGER: Px = [[15, 3, 'v'], [16, 4, 'v'], [15, 4, 'w'], [16, 3, 'w']];

const eyes = (blink: boolean): Px => (blink ? CLOSED : EYES);

const FEATURES: Readonly<Record<Expression, (blink: boolean, talk: number) => Px>> = {
  neutral: (b) => [...eyes(b), ...BLUSH, ...SMILE],
  focused: () => [[8, 7, 'O'], [9, 7, 'O'], [12, 7, 'O'], [13, 7, 'O'], [8, 9, 'O'], [9, 9, 'O'], [8, 10, 'O'], [9, 10, 'O'], [12, 9, 'O'], [13, 9, 'O'], [12, 10, 'O'], [13, 10, 'O'], ...BLUSH, [10, 12, 'O'], [11, 12, 'O']],
  thinking: (b) => [...(b ? CLOSED : [[9, 8, 'O'], [9, 9, 'O'], [13, 8, 'O'], [13, 9, 'O']] as Px), [12, 6, 'O'], [13, 6, 'O'], ...BLUSH, [10, 12, 'o'], [11, 12, 'o']],
  happy: () => [[7, 10, 'O'], [8, 9, 'O'], [9, 9, 'O'], [10, 10, 'O'], [11, 10, 'O'], [12, 9, 'O'], [13, 9, 'O'], [14, 10, 'O'], ...BLUSH, ...OPEN.map(([x, y]) => [x, y, y === 12 ? 'O' : 'w'] as const)],
  worried: (b) => [...eyes(b), [7, 7, 'O'], [8, 6, 'O'], [14, 7, 'O'], [13, 6, 'O'], [10, 13, 'O'], [11, 12, 'O']],
  frustrated: () => [[7, 7, 'O'], [8, 7, 'O'], [9, 8, 'O'], [14, 7, 'O'], [13, 7, 'O'], [12, 8, 'O'], [8, 9, 'O'], [9, 9, 'O'], [8, 10, 'O'], [12, 9, 'O'], [13, 9, 'O'], [13, 10, 'O'], [9, 13, 'O'], [10, 12, 'O'], [11, 12, 'O'], [12, 13, 'O']],
  surprised: (b) => [...eyes(b), [8, 6, 'O'], [9, 6, 'O'], [12, 6, 'O'], [13, 6, 'O'], [10, 12, 'O'], [11, 12, 'O'], [10, 13, 'O'], [11, 13, 'O']],
  tired: () => [...HEAVY, [8, 11, 's'], [9, 11, 's'], [12, 11, 's'], [13, 11, 's'], ...BLUSH, [10, 12, 'o'], [11, 12, 'o']],
  yawn: () => [...CLOSED, ...BLUSH, [10, 11, 'O'], [11, 11, 'O'], [10, 12, 'w'], [11, 12, 'w'], [10, 13, 'O'], [11, 13, 'O']],
  asleep: () => [...CLOSED, [7, 9, 'o'], [14, 9, 'o'], ...BLUSH, [10, 13, 'o'], [11, 13, 'o']],
  talking: (b, t) => [...eyes(b), ...BLUSH, ...(t % 2 ? OPEN : SMILE)],
};

/** Talking takes over calm faces only; a worried or frustrated face keeps its meaning. */
const TALK_OVER: ReadonlySet<Expression> = new Set(['neutral', 'focused', 'thinking', 'tired']);

export function face3q(face: Expression, blink: boolean, talking = false, talkFrame = 0): FaceDrawing {
  const shown: Expression = talking && TALK_OVER.has(face) ? 'talking' : face;
  return {
    features: (FEATURES[shown] ?? FEATURES.neutral)(blink, talkFrame),
    marks: shown === 'worried' ? SWEAT : shown === 'frustrated' ? ANGER : [],
  };
}
