import type { HairStyle } from '../style';

/** Parted in the middle, falling either side of the forehead over a clipped back. */
export const CURTAINS: HairStyle = {
  sexes: 'm',
  standsFor: ['bob', 'long'],
  cap: true,
  loose: { ends: { from: 7, to: 10, reach: 0.45, last: 12 } },
  locks: 13,
  widths: [0, 0, 4.6, 5.6, 6, 6.2, 6.2, 6.2, 6.1, 5.9, 5.5, 4.9, 4.2],
  line: [
    { to: 0.1, row: 6 },
    { to: 0.3, row: 7.4 },
    { to: 0.47, row: 8.8 },
    { to: 0.8, row: 11.4 },
    { to: 1.7, row: 10.6 },
    { row: 11.4 },
  ],
  jut: { 8: 0.4, 9: 1.1, 10: 1.6 },
  jutBefore: 1.75,
  shade: 'lock',
  undercut: { from: 1.8, row: 7.6, tip: 3 },
  ears: 'under',
  lumps: [[1, 2.9, 2.8, 2.7, 2.2], [-1, 2.9, 2.8, 2.7, 2.2]],
  sideFringe: { 6: 10, 7: 11, 8: 11, 9: 10, 10: 8, 11: 8, 12: 8, 13: 9 },
  side: {
    fringe: [[3, 11, 11, 'base'], [4, 11, 12, 'base'], [5, 11, 13, 'base'], [6, 12, 13, 'base'], [7, 12, 13, 'base'], [8, 12, 13, 'shade'], [9, 12, 13, 'shade']],
    nape: [],
    lock: { to: 9 },
  },
  behind: ['************m.', '*********AtmA.', '*********AtAe.', '..*******ttAA.', '....fffttAhA..', '.....ttttAt...', '.....tttt.....'],
};
