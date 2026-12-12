/**
 * Outfits (docs/CHARACTERS.md section 4): an outfit is one overlay plus a body recolour (the
 * composer does the recolour). Torso layers: crop 16x10, anchor (8, 2) = neck point; at rest the
 * average torso outline is crop cols 4 and 11 (slim 4 and 10, broad 3 and 12), the top is rows 2-5,
 * the hem row 6, trousers rows 7-8; the chin covers row 1. Overlays stay inside cols 5-9 so they
 * fit the slim build.
 * Lower layers (skirt, dress): crop 16x8, anchor (8, 2) = hip point; crop row 0 is the waist.
 * Names: person-top-<tee|shirt|hoodie|blazer>-<view>, person-skirt-<stand|walk|sit>-<build>-<view>.
 */
import type { Sprite, SpriteSet } from '../format';
import { BUILDS, Canvas, GEO, LOWER_CROP, pad, TORSO_CROP, VIEWS, type Build, type Rows, type View } from './kit';
import { PERSON_PALETTE } from './palette';

const TOPS: Readonly<Record<string, Readonly<Record<View, Rows>>>> = {
  // tee: short sleeves (Y Z = skin) and a soft round neckline under the chin
  tee: { se: ['', '', '.......ss.......'], ne: ['', '', '......ttt.......'] },
  // shirt: white collar points round a skin V, placket buttons, breast pocket
  shirt: {
    se: ['', '', '......aSSa......', '.......aab......', '........b.......', '........b.t.....'],
    ne: ['', '', '......aaaa......', '.......tt.......'],
  },
  // hoodie: long sleeves; the hood bunched round the neck, drawstrings, kangaroo pocket
  hoodie: {
    se: ['', '...OTO....OTtO..', '...OtO..a.OtO...', '........a.a.....', '.....tttttt.....', '.....t....t.....'],
    ne: ['', '...OTO....OtO...', '....OOTTTTtOO...', '.....OTtttTO....', '......OTTtO.....', '.......OOO......'],
  },
  // blazer: the body is recoloured to the jacket (J j); the overlay is the shirt V (T) and lapels
  blazer: {
    se: ['', '', '.....jTTTTj.....', '......jTTj......', '.......jj.......', '........O.......', '........O.......'],
    ne: ['', '', '......jjjj......', '', '', '', '........j.......'],
  },
};

const TORSO_EXTRAS: Readonly<Record<string, Rows>> = {
  'person-acc-lanyard-se': ['', '', '.....A...A......', '.....A...A......', '......AkA.......', '......aaa.......', '......cic.......'],
  'person-acc-lanyard-ne': ['', '', '.....A....A.....'],
  'person-acc-tie-se': ['', '', '.......AA.......', '.......AA.......', '.......Aw.......', '.......AA.......', '........O.......'],
  'person-acc-pen-se': ['', '', '', '.........v......', '.........v......', '.........t......'],
};

const torso = (name: string, rows: Rows, note: string): Sprite => ({ name, anchor: TORSO_CROP.anchor, frames: [pad(rows, TORSO_CROP.w, TORSO_CROP.h)], note });

/** A-line skirt: from the waist (hip - 2) to above the knee, one px wider every other row. */
function skirtRows(b: Build, view: View, seated: boolean): string[] {
  const g = GEO[b];
  const c = new Canvas(LOWER_CROP.w, LOWER_CROP.h);
  const ox = 12 - LOWER_CROP.anchor[0];
  const rows = seated ? 4 : 5;
  for (let k = 0; k < rows; k++) {
    const grow = Math.floor(k / 2);
    const l = g.outL - grow - ox;
    const r = g.outR + grow + (seated && view === 'se' && k >= 2 ? 1 : 0) - ox;
    c.set(l, k, 'O').set(r, k, 'O');
    for (let x = l + 1; x < r; x++) c.set(x, k, x === r - 1 ? 'j' : 'J');
  }
  const hemL = g.outL - Math.floor((rows - 1) / 2) - ox;
  const hemR = g.outR + Math.floor((rows - 1) / 2) + (seated && view === 'se' ? 1 : 0) - ox;
  for (let x = hemL; x <= hemR; x++) c.set(x, rows, 'O');
  if (view === 'se') c.set(hemL + 1, rows - 1, 'j').set(hemL + 2, 1, 'a');
  return c.rows();
}

const skirt = (legs: 'stand' | 'walk' | 'sit', b: Build, v: View): Sprite => ({
  name: `person-skirt-${legs}-${b}-${v}`,
  anchor: LOWER_CROP.anchor,
  frames: [skirtRows(b, v, legs === 'sit')],
  note: `Chibi skirt / dress lower layer (${legs}, ${b}, ${v}): crop 16x8, anchor (8, 2) = hip point. Colour J j.`,
});

export const PEOPLE_OUTFITS: SpriteSet = {
  title: 'People: chibi outfits, torso cues and skirts',
  palette: PERSON_PALETTE,
  sprites: [
    ...Object.entries(TOPS).flatMap(([top, byView]) => VIEWS.map((v) => torso(`person-top-${top}-${v}`, byView[v], `Chibi top ${top} (${v}): torso layer 16x10, anchor (8, 2) = neck point.`))),
    ...Object.entries(TORSO_EXTRAS).map(([name, rows]) => torso(name, rows, 'Chibi torso cue: lanyard + ID card (strap A = team colour), boss tie (A), reviewer pen.')),
    ...(['stand', 'walk', 'sit'] as const).flatMap((legs) => BUILDS.flatMap((b) => VIEWS.map((v) => skirt(legs, b, v)))),
  ],
};
