import type { HairStyle } from '../style';

/** A plait over one shoulder. */
export const BRAID: HairStyle = {
  sexes: 'f',
  standsFor: ['long', 'swept'],
  cap: true,
  loose: { tail: { from: 13, to: 21, reach: 0.8 } },
  locks: 14,
  widths: [0, 0, 3.8, 5.1, 5.7, 6, 6.1, 6.1, 6.1, 6, 5.8, 5.6, 5.3, 4.8],
  line: [
    { to: 0.2, row: 7.6 },
    { to: 0.5, row: 8.6 },
    { to: 0.85, row: 9.6 },
    { to: 1.2, row: 13 },
    { to: 2.2, row: 13 },
    { row: 12.4 },
  ],
  lineLeft: [
    { to: 0.2, row: 7 },
    { to: 0.5, row: 8, tip: 0.8 },
    { to: 0.85, row: 9.4, tip: 0.8 },
    { to: 1.2, row: 12.4, notch: [0.6, 1.5] },
    { to: 1.8, row: 10.6 },
    { row: 11.6 },
  ],
  shade: 'wave',
  sideFringe: { 7: 12, 8: 11, 9: 10, 10: 9, 11: 8, 12: 8, 13: 8 },
  side: {
    fringe: [[4, 11, 12, 'base'], [5, 11, 12, 'base'], [6, 11, 13, 'base'], [7, 12, 13, 'base'], [8, 12, 13, 'shade']],
    nape: [[8, 0], [9, 0], [10, 1], [11, 1], [12, 2]],
    lock: { to: 13, inner: 'base' },
  },
  behind: ['.bmbbbmbbbmbm.', '.bbmbbbmbbbmA.', '.mbbmbbbmbbAe.', '..mbbmbbbmbAA.', '...dmbbmbmmhA.', '.....dmttmAt..', '.....tttt.....'],
  parts: [
    { kind: 'braid', at: 1.45, out: [4.8, 5.2, 5.4, 5.4, 5.3, 5.2, 5, 4.8, 4.6], top: 13, half: [1.6, 2, 1.5, 2, 1.5, 1.8, 1.3, 0.9, 1.2] },
  ],
};
