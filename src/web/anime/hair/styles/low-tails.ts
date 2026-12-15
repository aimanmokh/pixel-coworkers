import type { HairStyle } from '../style';

/** Two low tails over the shoulders. */
export const LOW_TAILS: HairStyle = {
  sexes: 'f',
  standsFor: ['ponytail', 'bob'],
  cap: true,
  loose: { tail: { from: 12, to: 21, reach: 1 } },
  locks: 15,
  widths: [0, 0, 3.7, 4.9, 5.5, 5.8, 5.9, 5.9, 5.9, 5.8, 5.6, 5.4, 5],
  line: [
    { to: 0.8, row: 9.1, tip: 0.4 },
    { to: 1.15, row: 12, notch: [0.7, 2] },
    { to: 1.7, row: 11 },
    { to: 2.4, row: 11.6 },
    { row: 11 },
  ],
  shade: 'lock',
  backParting: true,
  sideFringe: { 7: 12, 8: 9, 9: 9, 10: 9, 11: 9, 12: 9, 13: 9 },
  side: {
    fringe: [[4, 11, 12, 'base'], [5, 11, 12, 'base'], [6, 11, 13, 'base'], [7, 11, 13, 'base'], [8, 11, 13, 'shade'], [9, 11, 13, 'shade']],
    nape: [[8, 1], [9, 1], [10, 1], [11, 2], [12, 3]],
    lock: { to: 12, inner: 'base' },
  },
  behind: ['.bmbbbmbbbmbm.', '.bbmbbbmbbbmA.', '.mbbmbbbmbbAe.', '..mbbmbbmbtAA.', '...dmmmmttAhA.', '.....ttttAt...', '.....tttt.....'],
  parts: [
    { kind: 'tail', at: 1.95, out: [5.2, 5.6, 6, 6.1, 6.1, 6, 5.8, 5.6, 5.3, 5], top: 12, half: [1.1, 1.6, 2, 2.1, 2.1, 2, 1.8, 1.5, 1.1, 0.6] },
    { kind: 'tail', at: -1.95, out: [5.2, 5.6, 6, 6.1, 6.1, 6, 5.8, 5.6, 5.3, 5], top: 12, half: [1.1, 1.6, 2, 2.1, 2.1, 2, 1.8, 1.5, 1.1, 0.6] },
  ],
};
