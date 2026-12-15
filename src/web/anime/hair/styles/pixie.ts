import type { HairStyle } from '../style';

/** Cropped, with a long side-swept fringe. */
export const PIXIE: HairStyle = {
  sexes: 'f',
  standsFor: ['short', 'buzz', 'swept', 'bald'],
  loose: { ends: { from: 7, to: 10, reach: 0.45 } },
  locks: 13,
  widths: [0, 0, 3.9, 5.2, 5.8, 6, 6, 5.9, 5.6, 5.2, 4.8, 4.4, 3.7],
  line: [
    { to: 0.2, row: 9.2 },
    { to: 0.5, row: 9.6 },
    { to: 0.9, row: 10.2, tip: 0.6 },
    { to: 1.25, row: 11.4 },
    { to: 1.9, row: 9, tip: 1 },
    { row: 10.8, tip: 1.6 },
  ],
  lineLeft: [
    { to: 0.2, row: 8.6 },
    { to: 0.5, row: 7.8, tip: 0.5 },
    { to: 0.9, row: 8.4, tip: 0.8 },
    { to: 1.25, row: 11 },
    { to: 1.9, row: 9, tip: 1 },
    { row: 10.8, tip: 1.6 },
  ],
  jut: { 6: 0.4, 7: 0.8 },
  jutBehind: 1.2,
  shade: 'lock',
  ears: 'clear',
  lumps: [[2.8, 2.2, 3.6, 3.6, 2.2]],
  sideFringe: { 7: 11, 8: 10, 9: 9, 10: 9, 11: 9, 12: 9, 13: 9 },
  side: {
    fringe: [[3, 11, 11, 'base'], [4, 11, 12, 'base'], [5, 11, 13, 'base'], [6, 11, 13, 'base'], [7, 11, 13, 'base'], [8, 11, 13, 'shade'], [9, 12, 13, 'shade']],
    nape: [[8, 1], [9, 2], [10, 2], [11, 3], [12, 4]],
    lock: { to: 11 },
  },
  behind: ['.bbmbbbmbbmmd.', '..bmbbmbbAtmA.', '...mbmbbmAtAe.', '....mdmbmttAA.', '.....dmtttAhA.', '.....ttttAt...', '.....tttt.....'],
};
