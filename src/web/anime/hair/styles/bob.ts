import type { HairStyle } from '../style';

/** A blunt bob with a straight fringe. */
export const BOB: HairStyle = {
  sexes: 'f',
  standsFor: ['bob', 'short'],
  cap: true,
  loose: { ends: { from: 9, to: 13, reach: 0.6 } },
  locks: 15,
  widths: [0, 0, 3.8, 5.1, 5.8, 6.1, 6.3, 6.4, 6.5, 6.7, 6.9, 7.2, 7.4, 6.9],
  line: [
    { to: 0.85, row: 9.1, tip: 0.5 },
    { to: 1.3, row: 12.6 },
    { row: 13.2 },
  ],
  shade: 'lock',
  sideFringe: { 7: 13, 8: 9, 9: 9, 10: 9, 11: 8, 12: 8, 13: 8 },
  side: {
    fringe: [[4, 11, 12, 'base'], [5, 11, 13, 'base'], [6, 11, 13, 'base'], [7, 11, 13, 'base'], [8, 11, 13, 'shade']],
    nape: [[8, 0], [9, 0], [10, 0], [11, 0], [12, 0], [13, 1]],
    napeDark: 13,
    lock: { to: 13, inner: 'base' },
  },
  behind: ['bbmbbbmbbbmbm.', 'bbmbbbmbbbmbm.', 'bbmbbbmbbbmbe.', 'bbmbbbmbbbmbA.', 'mbmbbmmbbmmbA.', 'mmdmmdmmdmdt..', '.....tttt.....'],
};
