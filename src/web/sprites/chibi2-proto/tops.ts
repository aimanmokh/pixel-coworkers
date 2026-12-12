/**
 * Chibi v2 tops at 2x: torso layers, crop 28x16, anchor (14, 2) = neck point. The torso outline is
 * crop cols 6 and 21, the top rows 2-10, the hem row 11, trousers rows 12-13; the chin covers row 1.
 * Each top is an overlay plus a body recolour (tee: short sleeves; hoodie, shirt: long sleeves).
 */
import type { Sprite } from '../format';
import { pad, TORSO_CROP, type Rows, type View } from './kit';

const TOPS: Readonly<Record<string, Readonly<Record<View, Rows>>>> = {
  tee: {
    se: ['', '', '.............ssss...........', '..............ss............'],
    ne: ['', '', '............tttttt..........'],
  },
  hoodie: {
    se: [
      '',
      '..OOTTTO............OTTtOO..',
      '.OTTTtO..............OtTtO..',
      '..OOtO.....a...a......OtO...',
      '...........a...a............',
      '...........O...O............',
      '.........ttttttttt..........',
      '.........t.......t..........',
      '.........t.......t..........',
      '.........ttttttttt..........',
    ],
    ne: [
      '',
      '...OOTTTO..........OTTtOO...',
      '....OOTTTTTTTTTTTTTTtOO.....',
      '.....OTTtttttttttTTtO.......',
      '......OTTtttttttTTtO........',
      '.......OTTTttttTTtO.........',
      '........OOTTTTTtOO..........',
      '..........OOOOOO............',
    ],
  },
  shirt: {
    se: [
      '',
      '',
      '..........aaSSSaa...........',
      '...........aaSaa....ttt.....',
      '.............b......t.t.....',
      '.............b......ttt.....',
      '.............b..............',
      '.............b..............',
    ],
    ne: ['', '', '..........aaaaaaa...........', '...........ttttt............'],
  },
};

export const CHIBI2_TOPS: readonly Sprite[] = Object.entries(TOPS).flatMap(([top, byView]) =>
  (['se', 'ne'] as const).map((v) => ({
    name: `chibi2-top-${top}-${v}`,
    anchor: TORSO_CROP.anchor,
    frames: [pad(byView[v], TORSO_CROP.w, TORSO_CROP.h)],
    note: `Chibi v2 top ${top} (${v}): crop 28x16, anchor (14, 2) = neck point.`,
  })),
);
