import type { Sprite, SpriteSet } from '../format';
import { BUILDS, forBuild, type Build, type BuildCols, type View } from './kit';
import { PERSON_PALETTE } from './palette';

/**
 * Outfit layers (docs/CHARACTERS.md section 4). An outfit = one overlay + a recolour rule for the body
 * (see palette.ts). Torso overlays are 24x16 crops anchored at the NECK point (12, 1) and work on
 * every build and every pose because every body keeps the same torso core at the neck anchor, and
 * hands that cross the chest are redrawn on top from the `-front` layer.
 * Rules kept by every torso overlay: nothing below crop row 9 (= the hem row, neck + 8), so the
 * breathe row operation and seated bodies stay correct; nothing outside columns 8-14 below crop
 * row 2 (fits the slim chest, 7 px).
 *
 * Lower layers (skirt; a dress is the same layer with J j = the top colour) are 24x20 crops anchored
 * at (12, 19), drawn at hipAt(): `person-skirt-<stand|walk|sit>-<build>-<view>`.
 *
 * Names: person-top-<tee|shirt|hoodie|blazer>-<se|ne>, person-skirt-*.
 */

const EMPTY = '........................';
const T_EMPTY: readonly string[] = Array.from({ length: 16 }, () => EMPTY);

/** Pixels in frame coordinates at rest (neck (12, 15)) -> torso crop rows (crop row 0 = frame row 14). */
function torsoRows(px: ReadonlyArray<readonly [number, number, string]>): string[] {
  const grid = T_EMPTY.map((r) => [...r]);
  for (const [x, y, k] of px) grid[y - 14]![x] = k;
  return grid.map((r) => r.join(''));
}
const vline = (x: number, y0: number, y1: number, k: string): Array<[number, number, string]> =>
  Array.from({ length: y1 - y0 + 1 }, (_, i) => [x, y0 + i, k] as [number, number, string]);

const torso = (name: string, note: string, rows: string[]): Sprite => ({ name, anchor: [12, 1], note, frames: [rows] });

export const TOPS: readonly Sprite[] = [
  torso('person-top-tee-se', 'Tee: crew neckline (short sleeves: body Y Z = S s).', torsoRows([[10, 16, 't'], [11, 16, 't'], [12, 16, 't']])),
  torso('person-top-tee-ne', 'Tee, back view: neckband.', torsoRows([[10, 16, 't'], [11, 16, 't'], [12, 16, 't']])),
  torso('person-top-shirt-se', 'Collared shirt: collar points, button placket, breast pocket (long sleeves: Y Z = T t).', torsoRows([
    [9, 15, 'O'], [9, 16, 'W'], [10, 16, 'W'], [10, 17, 'O'], [13, 15, 'O'], [13, 16, 'W'], [12, 16, 'W'], [12, 17, 'O'], [11, 16, 'O'],
    ...vline(11, 17, 23, 't'), [11, 19, 'W'], [11, 22, 'W'], [13, 19, 't'], [14, 19, 't'], [14, 20, 't'], [14, 21, 't'], [13, 21, 't'],
  ])),
  torso('person-top-shirt-ne', 'Collared shirt, back view: collar band and yoke seam.', torsoRows([[9, 15, 'O'], [10, 15, 'T'], [11, 15, 'T'], [12, 15, 'T'], [13, 15, 'O'], [10, 16, 't'], [11, 16, 't'], [12, 16, 't'], [9, 18, 't'], [10, 18, 't'], [12, 18, 't'], [13, 18, 't']])),
  torso('person-top-hoodie-se', 'Hoodie: hood bunched behind the neck, drawstrings, kangaroo pocket (long sleeves).', torsoRows([
    [7, 14, 'O'], [8, 14, 'O'], [6, 15, 'O'], [7, 15, 'T'], [8, 15, 't'], [9, 15, 't'], [13, 15, 't'], [14, 15, 'T'], [15, 15, 'O'], [14, 14, 'O'], [15, 14, 'O'],
    [10, 16, 'W'], [10, 17, 'W'], [10, 18, 'W'], [12, 16, 'W'], [12, 17, 'W'], [12, 18, 'W'],
    [9, 21, 't'], [10, 21, 't'], [11, 21, 't'], [12, 21, 't'], [13, 21, 't'], [14, 21, 't'], [9, 22, 't'], [14, 22, 't'],
  ])),
  torso('person-top-hoodie-ne', 'Hoodie, back view: the hood lies on the upper back.', torsoRows([
    [8, 15, 'O'], [9, 15, 't'], [10, 15, 't'], [11, 15, 't'], [12, 15, 't'], [13, 15, 't'], [14, 15, 'O'],
    [7, 16, 'O'], [8, 16, 'T'], [9, 16, 'T'], [10, 16, 'T'], [11, 16, 'T'], [12, 16, 'T'], [13, 16, 't'], [14, 16, 't'], [15, 16, 'O'],
    [8, 17, 'O'], [9, 17, 'T'], [10, 17, 'T'], [11, 17, 'T'], [12, 17, 't'], [13, 17, 't'], [14, 17, 'O'],
    [9, 18, 'O'], [10, 18, 't'], [11, 18, 't'], [12, 18, 't'], [13, 18, 'O'],
    [10, 19, 'O'], [11, 19, 'O'], [12, 19, 'O'],
  ])),
  torso('person-top-blazer-se', 'Blazer: body drawn with T t Y Z -> J j J j; this layer adds the shirt V (T), lapels, buttons and pocket flaps.', torsoRows([
    [10, 15, 'W'], [11, 15, 'T'], [12, 15, 'W'],
    [9, 16, 'j'], [10, 16, 'T'], [11, 16, 'T'], [12, 16, 'T'], [13, 16, 'j'],
    [9, 17, 'J'], [10, 17, 'j'], [11, 17, 'T'], [12, 17, 'j'], [13, 17, 'J'],
    [10, 18, 'J'], [11, 18, 'j'], [12, 18, 'J'],
    ...vline(11, 19, 23, 'j'), [12, 20, 'O'], [12, 22, 'O'],
    [8, 22, 'j'], [9, 22, 'j'], [13, 22, 'j'], [14, 22, 'j'],
  ])),
  torso('person-top-blazer-ne', 'Blazer, back view: collar and centre vent seam.', torsoRows([[9, 15, 'j'], [10, 15, 'j'], [11, 15, 'j'], [12, 15, 'j'], [13, 15, 'j'], ...vline(11, 20, 23, 'j')])),
];

/* ------------------------------------------------------------------ skirts (lower layer) */

const repeat = (row: string, n: number): string[] => Array.from({ length: n }, () => row);

/** A-line skirt, waist (frame row 24) to above the knee (row 32), average build, crop rows 0-19. */
const SKIRT_STAND: readonly string[] = [
  ...repeat(EMPTY, 4),
  '.......OJJJJJJJjO.......',
  '.......OJJJJJJJjO.......',
  '.......OJJJJJJJjO.......',
  '......OJJjJJJJJjjO......',
  '......OJJjJJJJJjjO......',
  '.....OJJJjJJJJJJjjO.....',
  '.....OJJjJJJJJJjJjO.....',
  '.....OjjjjjjjjjjjjO.....',
  '......OOOOOOOOOOOO......',
  ...repeat(EMPTY, 7),
];
/** Walk: the hem swings 1 px on contact frames. */
const SKIRT_SWING: readonly string[] = [
  ...SKIRT_STAND.slice(0, 9),
  '.....OJJJjJJJJJJjjO.....',
  '....OJJJjJJJJJJjJjO.....',
  '....OjjjjjjjjjjjjjO.....',
  '.....OOOOOOOOOOOOO......',
  ...repeat(EMPTY, 7),
];
const up = (rows: readonly string[]): string[] => [...rows.slice(1), EMPTY];

/** Seated: the skirt covers the hips and the lap to the knees (frame rows 32-34 = crop rows 12-14). */
const SKIRT_SIT: Record<View, readonly string[]> = {
  se: [...repeat(EMPTY, 12), '.......OJJJJJJJJJjO.....', '.......OJJJJJJJJJjO.....', '........OOOOOOjjjjjO....', ...repeat(EMPTY, 5)],
  ne: [...repeat(EMPTY, 12), '.......OJJJJJJJjOJJO....', '.......OJJJJJJJjOJjO....', '........OOOOOOOOOjjO....', ...repeat(EMPTY, 5)],
};

// columns as in seat.ts / the torso core: slim deletes one, broad duplicates one each side
const STAND_COLS: BuildCols = { del: 13, left: 9, right: 14 };
const SIT_COLS: Record<View, BuildCols> = { se: { del: 12, left: 9, right: 15 }, ne: { del: 11, left: 9, right: 15 } };

function skirts(build: Build, view: View): Sprite[] {
  const b = (rows: readonly string[], cols = STAND_COLS): string[] => forBuild(rows, build, cols);
  return [
    { name: `person-skirt-stand-${build}-${view}`, anchor: [12, 19], note: `Skirt (J j) / dress (J j = top), standing, ${build}. Legs below show P p = tights or skin.`, frames: [b(SKIRT_STAND)] },
    {
      name: `person-skirt-walk-${build}-${view}`,
      anchor: [12, 19],
      fps: 8,
      note: `Skirt for the walk cycle (${build}): hem swings on contact, rises 1 px on passing frames like the body.`,
      frames: [b(SKIRT_SWING), b(up(SKIRT_STAND)), b(SKIRT_SWING), b(up(SKIRT_STAND))],
    },
    { name: `person-skirt-sit-${build}-${view}`, anchor: [12, 19], note: `Skirt seated (${build}, ${view}): over the hips and the lap to the knees.`, frames: [b(SKIRT_SIT[view], SIT_COLS[view])] },
  ];
}

export const PEOPLE_OUTFITS: SpriteSet = {
  title: 'People: outfit layers (torso overlays at the neck, skirts at the hip)',
  palette: PERSON_PALETTE,
  sprites: [...TOPS, ...BUILDS.flatMap((b) => (['se', 'ne'] as const).flatMap((v) => skirts(b, v)))],
};
