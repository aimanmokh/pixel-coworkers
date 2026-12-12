/**
 * Head accessories (docs/CHARACTERS.md section 6): head layers, crop 18x18, anchor (2, 3).
 * Glasses (layer 7, before the face; frames f, light lenses), beard (layer 5, H h, the mouth stays
 * clear), headphones (band k l, cup A on the visible ear), cap (A, brim toward the facing side),
 * pencil behind the visible ear (Plan cue). Names: person-acc-<name>-<se|ne>.
 */
import type { Sprite, SpriteSet } from '../format';
import { flipRows, HEAD_CROP, pad, VIEWS, type Rows, type View } from './kit';
import { PERSON_PALETTE } from './palette';

const HEADPHONES_SE: Rows = [
  '......OOOOOO......',
  '....OOkllllkOO....',
  '...Ok........kO...',
  '..Ok..........kO..',
  '.Ok...............',
  '.Ok...............',
  'OOOO..............',
  'OAAAO.............',
  'OAAkO.............',
  'OAAkO.............',
  '.OOO..............',
];

const PENCIL_SE: Rows = ['', '', '', '', '', '', '', '.OOOOOO...........', 'Ouxxxyk...........', '.OOOOOO...........'];

const ACCESSORIES: Readonly<Record<string, Readonly<Record<View, Rows>>>> = {
  glasses: {
    se: ['', '', '', '', '', '', '', '', '.....ff...ff......', '.......f..ff..f...', '.......f..ff..f...', '........ff..ff....'],
    ne: ['', '', '', '', '', '', '', '', '..............ff..'],
  },
  beard: {
    se: ['', '', '', '', '', '', '', '', '', '', '....hO............', '....HhO.......hO..', '....HHhO....OhHO..', '.....OHHhhhhHHO...', '......OHHHHHHO....', '.......OOOOOO.....'],
    ne: ['', '', '', '', '', '', '', '', '', '', '', '.............hO...', '..........OhHO....', '.......OhhhhO.....', '........OOOO......'],
  },
  headphones: { se: HEADPHONES_SE, ne: flipRows(pad(HEADPHONES_SE, 18, 11)) },
  cap: {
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
  },
  pencil: { se: PENCIL_SE, ne: flipRows(pad(PENCIL_SE, 18, 10)) },
};

const acc = (name: string, v: View): Sprite => ({
  name: `person-acc-${name}-${v}`,
  anchor: HEAD_CROP.anchor,
  frames: [pad(ACCESSORIES[name]![v], HEAD_CROP.w, HEAD_CROP.h)],
  note: `Chibi ${name} (${v}): head layer 18x18, anchor (2, 3) = head-box top-left.`,
});

export const PEOPLE_ACCESSORIES: SpriteSet = {
  title: 'People: chibi head accessories',
  palette: PERSON_PALETTE,
  sprites: Object.keys(ACCESSORIES).flatMap((name) => VIEWS.map((v) => acc(name, v))),
};
