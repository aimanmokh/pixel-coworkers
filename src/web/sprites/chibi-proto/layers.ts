/**
 * Chibi prototype layers (docs/CHIBI.md).
 *
 * Head layers: crop 18x18, anchor (2, 3) = head-box top-left (the head box is crop cols 2-15,
 * rows 3-14). In se the eyes sit at crop (8-9, 8-10) and (12-13, 8-10), the mouth at (10-11, 12),
 * the blush at (6-7, 11) and (14, 11); hair and headwear never cover crop rows 8-13 between cols
 * 6 and 14 (the face zone).
 * Torso layers: crop 16x10, anchor (8, 2) = neck point; at rest the average torso outline is crop
 * cols 4 and 11, the top rows 2-5, the hem row 6, trousers rows 7-8; the chin covers row 1, cols 5-10.
 */
import type { Sprite } from '../format';
import type { Rows } from '../people/kit';
import { HEAD_CROP, TORSO_CROP, type View } from './kit';

const head = (name: string, frames: readonly Rows[], note: string): Sprite => ({ name, anchor: HEAD_CROP.anchor, frames, note });
const torso = (name: string, rows: Rows, note: string): Sprite => ({ name, anchor: TORSO_CROP.anchor, frames: [rows], note });

/* ------------------------------------------------------------------ hair */

const HAIR: Record<string, Record<View, Rows>> = {
  short: {
    se: [
      '..................',
      '......OOOOOO......',
      '....OOHHHHHHOO....',
      '...OHHHHHHHHHHO...',
      '..OHHHHHHHHHHHHO..',
      '.OHHhHHHHHHHHHHHO.',
      '.OHhHHHHHHHHHHHHO.',
      '.OhHHhHhhHhhHhhhO.',
      '.OhHHO........OhO.',
      '.OhHO.........OO..',
      '.OhhO.............',
      '..OhO.............',
      '...O..............',
      '..................',
      '..................',
      '..................',
      '..................',
      '..................',
    ],
    ne: [
      '..................',
      '......OOOOOO......',
      '....OOHHHHHHOO....',
      '...OHHHHHHHHHHO...',
      '..OHHHHHHHHHHHHO..',
      '.OHHHHHHHHHHHHHHO.',
      '.OHHHHHHHHHHHHHhO.',
      '.OHHHHHHHHHHHHhhO.',
      '.OHHHHHHHHHHHhhO..',
      '.OhHHHHHHHHHhhO...',
      '.OhHHHHHHHHHhO....',
      '..OhhHHHHHhhO.....',
      '...OOhhhhhOO......',
      '.....OOOOO........',
      '..................',
      '..................',
      '..................',
      '..................',
    ],
  },
  long: {
    se: [
      '..................',
      '......OOOOOO......',
      '....OOHHHHHHOO....',
      '...OHHHHHHHHHHO...',
      '..OHHHHHHhHHHHHO..',
      '.OHHhHHHHhHHHHHHO.',
      '.OHhHHHHHhHHHHHHO.',
      '.OhHHHHHHOhHHHHHO.',
      '.OhHHHO.......OhO.',
      '.OhHHO........OhO.',
      '.OhHHO........OhO.',
      '.OhHHO........OhO.',
      '.OhHHhO.......OhO.',
      '.OhHHhO.......OhO.',
      '..OhHhO.......OO..',
      '..OhhO............',
      '...OO.............',
      '..................',
    ],
    ne: [
      '..................',
      '......OOOOOO......',
      '....OOHHHHHHOO....',
      '...OHHHHHHHHHHO...',
      '..OHHHHHHHHHHHHO..',
      '.OHHHHHHHHHHHHHhO.',
      '.OHHHHHHHHHHHHHhO.',
      '.OHHHHHHHHHHHHhhO.',
      '.OHHHHHHHHHHHHhhO.',
      '.OHHHHHHHHHHHhhO..',
      '.OHHHHHHHHHHHhhO..',
      '.OhHHHHHHHHHHhhO..',
      '.OhHHHHHHHHHHhhO..',
      '.OhHHHHHHHHHhhhO..',
      '..OhHHHHHHHhhhO...',
      '..OhhhHHHHhhhO....',
      '...OOOhhhhOOO.....',
      '......OOOO........',
    ],
  },
  tudung: {
    se: [
      '..................',
      '......OOOOOO......',
      '....OOHHHHHHOO....',
      '...OHHHHHHHHHHO...',
      '..OHHHHHHHHHHHHO..',
      '.OHHHHHHHHHHHHHHO.',
      '.OHHHHhhhhhhhhHHO.',
      '.OHHHhO.......hHO.',
      '.OHHhO.........hO.',
      '.OHHhO.........hO.',
      '.OHHhO.........hO.',
      '.OHHhO.........hO.',
      '.OHHHhO.......hHO.',
      'OHHHHHhO.....OhHHO',
      'OHHHHHHhhhhhhHHHHO',
      'OhHHHHHHHHHHHHHHhO',
      '.OhhhHHHHHHHHHhhO.',
      '..OOOhhhhhhhhOOO..',
    ],
    ne: [
      '..................',
      '......OOOOOO......',
      '....OOHHHHHHOO....',
      '...OHHHHHHHHHHO...',
      '..OHHHHHHHHHHHHO..',
      '.OHHHHHHHHHHHHHhO.',
      '.OHHHHHHHHHHHHHhO.',
      '.OHHHHHHHHHHHHhhO.',
      '.OHHHHHHHHHHHHhhO.',
      '.OHHHHHHHHHHHhhhO.',
      '.OHHHHHHHHHHHhhhO.',
      '.OHHHHHHHHHHHhhhO.',
      '.OHHHHHHHHHHHhhhO.',
      'OHHHHHHHHHHHHhhhhO',
      'OHHHHHHHHHHHHhhhhO',
      'OhHHHHHHHHHHHHhhhO',
      '.OhhHHHHHHHHHhhhO.',
      '..OOOhhhhhhhhOOO..',
    ],
  },
};

/* ------------------------------------------------------------------ headwear and glasses */

const CAP: Record<View, Rows> = {
  se: [
    '......OOOOOO......',
    '....OOAAAAAAOO....',
    '...OAAAAAWAAAAO...',
    '..OAAAAAAAAAAAAO..',
    '.OAAAAAAAAAAAAAO..',
    '.OAAAAAAAAAAAAAOOO',
    '..OOOOOOOOOAAAAAAO',
    '...........OOOOOO.',
  ],
  ne: [
    '......OOOOOO......',
    '....OOAAAAAAOO....',
    '...OAAAAAWAAAAO...',
    '..OAAAAAAAAAAAAO..',
    '.OAAAAAAAAAAAAAAO.',
    '.OAAAAAOOOAAAAAAOO',
    '..OOOOOkkkOOOOAAAO',
    '.......OOO....OOO.',
  ],
};

const GLASSES: Record<View, Rows> = {
  se: [
    '', '', '', '', '', '', '', '',
    '.....ff...ff......',
    '.......f..ff..f...',
    '.......f..ff..f...',
    '........ff..ff....',
  ],
  ne: ['', '', '', '', '', '', '', '', '..............ff..'],
};

const pad = (rows: Rows, w = HEAD_CROP.w, h = HEAD_CROP.h): string[] =>
  Array.from({ length: h }, (_, i) => (rows[i] ?? '').padEnd(w, '.').slice(0, w));

/* ------------------------------------------------------------------ tops and torso accessories */

const TOPS: Record<string, Record<View, Rows>> = {
  // tee: recolour only (short sleeves, Y Z = skin) plus a soft round neckline under the chin
  tee: {
    se: ['', '', '.......ss.......'],
    ne: ['', '', '......ttt.......'],
  },
  // hoodie: long sleeves (Y Z = T t) plus the hood bunched round the neck, drawstrings, pocket
  hoodie: {
    se: [
      '',
      '...OTO....OTtO..',
      '...OtO..a.OtO...',
      '........a.a.....',
      '.....tttttt.....',
      '.....t....t.....',
    ],
    ne: [
      '',
      '...OTO....OtO...',
      '....OOTTTTtOO...',
      '.....OTtttTO....',
      '......OTTtO.....',
      '.......OOO......',
    ],
  },
};

const LANYARD: Record<View, Rows> = {
  se: ['', '', '.....A...A......', '.....A...A......', '......AkA.......', '......aaa.......', '......cic.......'],
  ne: ['', '', '.....A....A.....'],
};

const padT = (rows: Rows): string[] => pad(rows, TORSO_CROP.w, TORSO_CROP.h);

/* ------------------------------------------------------------------ faces (se only) */

export type ChibiFace = 'neutral' | 'blink' | 'happy' | 'worried' | 'focused' | 'asleep' | 'talking';
type Px = readonly [x: number, y: number, k: string];

/** Head-box coordinates (add (2, 3) for the crop). Eyes 2x3 with a top-left glint, blush `u`. */
const EYE_L: readonly Px[] = [[6, 5, 'W'], [7, 5, 'O'], [6, 6, 'O'], [7, 6, 'O'], [6, 7, 'O'], [7, 7, 'O']];
const EYE_R: readonly Px[] = [[10, 5, 'W'], [11, 5, 'O'], [10, 6, 'O'], [11, 6, 'O'], [10, 7, 'O'], [11, 7, 'O']];
const EYES = [...EYE_L, ...EYE_R];
const BLUSH: readonly Px[] = [[4, 8, 'u'], [5, 8, 'u'], [12, 8, 'u']];
const SMILE: readonly Px[] = [[9, 9, 'w']];

const FACES: Record<ChibiFace, readonly (readonly Px[])[]> = {
  neutral: [[...EYES, ...BLUSH, ...SMILE]],
  blink: [[[6, 7, 'O'], [7, 7, 'O'], [10, 7, 'O'], [11, 7, 'O'], ...BLUSH, ...SMILE]],
  happy: [[[5, 7, 'O'], [6, 6, 'O'], [7, 6, 'O'], [8, 7, 'O'], [9, 7, 'O'], [10, 6, 'O'], [11, 6, 'O'], [12, 7, 'O'], ...BLUSH, [8, 9, 'O'], [9, 9, 'O'], [8, 10, 'w'], [9, 10, 'w']]],
  worried: [[...EYES, [5, 4, 'O'], [6, 3, 'O'], [12, 4, 'O'], [11, 3, 'O'], ...BLUSH, [8, 10, 'O'], [9, 9, 'O'],
    // sweat drop outside the head, top right (shows in ne too)
    [15, 3, 'D'], [15, 4, 'D'], [14, 4, 'E'], [15, 5, 'E'], [14, 5, 'E']]],
  focused: [[[6, 4, 'O'], [7, 4, 'O'], [10, 4, 'O'], [11, 4, 'O'], [6, 6, 'O'], [7, 6, 'O'], [6, 7, 'O'], [7, 7, 'O'], [10, 6, 'O'], [11, 6, 'O'], [10, 7, 'O'], [11, 7, 'O'], [8, 9, 'O'], [9, 9, 'O']]],
  asleep: [[[6, 7, 'O'], [7, 7, 'O'], [10, 7, 'O'], [11, 7, 'O'], [5, 6, 'o'], [12, 6, 'o'], ...BLUSH, [9, 9, 'o'],
    // "z" (the game draws Zz in code; shown here for the look)
    [13, -2, 'D'], [14, -2, 'D'], [14, -1, 'D'], [13, 0, 'D'], [14, 0, 'D']]],
  talking: [
    [...EYES, ...BLUSH, ...SMILE],
    [...EYES, ...BLUSH, [8, 9, 'O'], [9, 9, 'O'], [8, 10, 'w'], [9, 10, 'O']],
  ],
};

function faceFrame(px: readonly Px[]): string[] {
  const g = Array.from({ length: HEAD_CROP.h }, () => Array.from({ length: HEAD_CROP.w }, () => '.'));
  for (const [x, y, k] of px) {
    const cx = x + HEAD_CROP.anchor[0];
    const cy = y + HEAD_CROP.anchor[1];
    if (cy >= 0 && cy < HEAD_CROP.h && cx >= 0 && cx < HEAD_CROP.w) g[cy]![cx] = k;
  }
  return g.map((r) => r.join(''));
}

/** Face pixel tables in head-box coordinates, for the runtime's code-drawn faces. */
export const CHIBI_FACE_PIXELS = FACES;

/* ------------------------------------------------------------------ the layer sprites */

const VIEWS: readonly View[] = ['se', 'ne'];

export const CHIBI_LAYERS: readonly Sprite[] = [
  ...Object.entries(HAIR).flatMap(([style, byView]) =>
    VIEWS.map((v) => head(`chibi-hair-${style}-${v}`, [pad(byView[v])], `Chibi hair ${style} (${v}), head layer 18x18, anchor (2, 3) = head-box top-left. Colour H h.`)),
  ),
  ...VIEWS.map((v) => head(`chibi-acc-cap-${v}`, [pad(CAP[v])], `Chibi cap (${v}) in the accent / team colour A, brim points the way the person faces.`)),
  ...VIEWS.map((v) => head(`chibi-acc-glasses-${v}`, [pad(GLASSES[v])], `Chibi glasses (${v}), drawn before the face.`)),
  ...Object.entries(TOPS).flatMap(([top, byView]) =>
    VIEWS.map((v) => torso(`chibi-top-${top}-${v}`, padT(byView[v]), `Chibi top ${top} (${v}), torso layer 16x10, anchor (8, 2) = neck point.`)),
  ),
  ...VIEWS.map((v) => torso(`chibi-acc-lanyard-${v}`, padT(LANYARD[v]), `Chibi lanyard + ID card (${v}), strap in the team colour A.`)),
  ...(Object.keys(FACES) as ChibiFace[]).map((k) =>
    head(`chibi-face-${k}`, FACES[k].map(faceFrame), `Chibi face ${k} (se only; marks show in ne too). In the game these stay code-drawn pixel tables (CHIBI_FACE_PIXELS).`),
  ),
];
