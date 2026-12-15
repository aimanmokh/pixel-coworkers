import { rgb } from './pixels';

/** The things people hold, as small pixel drawings: one seen flat on, one from the side. */

export interface PropArt {
  readonly front: readonly string[];
  readonly side: readonly string[];
}
export type PropName = 'phone' | 'mug' | 'bun' | 'book' | 'box' | 'paper' | 'sheet' | 'folder' | 'marker' | 'paddle' | 'palm' | 'finger';

/** Letters a drawing is made of; S, s and D are the holder's skin, light to dark. */
export const PROP_INKS: Readonly<Record<string, number>> = {
  k: rgb('2b3140'), e: rgb('dfe6f5'), C: rgb('8fdcff'), W: rgb('ffffff'), w: rgb('d5dbe6'), g: rgb('9aa6bb'),
  t: rgb('e2574c'), T: rgb('b23c36'), o: rgb('5a3a28'), u: rgb('f0b35e'), U: rgb('c9853a'), n: rgb('7dbb5a'),
  b: rgb('3f76c4'), B: rgb('2d5795'), p: rgb('fbf3df'), P: rgb('ddcfae'),
  x: rgb('d9a871'), X: rgb('b9854e'), y: rgb('8f6238'), z: rgb('f0dcae'), h: rgb('c99a5e'),
};

export const PROPS: Readonly<Record<PropName, PropArt>> = {
  phone: { front: ['ek', 'ek', 'ek'], side: ['eke', 'eCe', 'eke'] },
  mug: { front: ['ooo.', 'WWwg', 'WWwg', 'WWw.'], side: ['.ooo', 'gWWw', 'gWWw', '.WWw'] },
  bun: { front: ['.uu.', 'uuuU', 'nnnn', 'UUUU'], side: ['.uu.', 'uuuU', 'nnnn', 'UUUU'] },
  book: { front: ['bppPppB', 'bppPppB', 'bppPppB', 'BBBBBBB'], side: ['pB.', 'pbB', 'pbB', '.BB'] },
  box: { front: ['xxxzxxX', 'xxxzxxX', 'XXXzXXX', 'xxxxxxX', 'yyyyyyy'], side: ['xxzxX', 'xxzxX', 'XXzXX', 'xxxxX', 'yyyyy'] },
  paper: { front: ['WWWWw', 'WgggW', 'WWWWw', 'WggWw', 'wwwww'], side: ['.W', '.W', 'Ww', 'Ww', 'w.'] },
  sheet: { front: ['WWWW', 'WggW', 'wwww'], side: ['WWWW', 'wwww'] },
  folder: { front: ['uuu..', 'zzzzU', 'zzzzU', 'UUUUU'], side: ['zzzzU', 'UUUUU'] },
  marker: { front: ['b', 'W', 'w'], side: ['b', 'W', 'w'] },
  paddle: { front: ['.tt.', 'tttT', 'tttT', '.TT.', '.hh.'], side: ['.tt.', 'tttT', 'tttT', '.TT.', '.hh.'] },
  palm: { front: ['SDSDSDs', 'SDSDSDs', 'SSSSSSs', '.SSSSs.'], side: ['SSSD', 'DDDS', 'SSSS', 'SSSs'] },
  finger: { front: ['S'], side: ['S'] },
};
