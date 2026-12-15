import type { HairStyle } from '../style';

/** A long fringe swept over one eye. */
export const SIDE_FRINGE: HairStyle = {
  sexes: 'm',
  standsFor: ['swept', 'bob'],
  cap: true,
  loose: { ends: { from: 8, to: 11, reach: 0.45 } },
  locks: 13,
  widths: [0, 2.6, 4.6, 5.6, 6, 6.2, 6.2, 6.1, 6, 5.9, 5.8, 5.8, 5.8, 5.8, 5.4],
  line: [
    { to: 0.12, row: 9.4 },
    { to: 0.6, row: 7.8, tip: 1.4 },
    { to: 1, row: 8, tip: 1.5 },
    { to: 1.4, row: 11.5, tip: 1 },
    { to: 2.1, row: 11, tip: 1.4 },
    { row: 11.4, tip: 1.8 },
  ],
  lineLeft: [
    { to: 0.12, row: 10.4 },
    { to: 0.3, row: 11.6 },
    { to: 0.62, row: 12.6 },
    { to: 0.9, row: 12.4 },
    { to: 1.4, row: 13.4, tip: 1 },
    { to: 2.1, row: 13.4, tip: 0.8 },
    { row: 11.4, tip: 1 },
  ],
  jut: { 6: 0.4, 7: 1, 10: 0.6, 11: 1.2 },
  shade: 'lock',
  ears: 'under',
  lumps: [[-0.6, 2, 2.6, 4.2, 2], [2.4, 2.4, 2.8, 3.2, 1.9]],
  side: {
    fringe: [[3, 11, 11, 'base'], [4, 11, 12, 'base'], [5, 11, 13, 'base'], [6, 11, 13, 'base'], [7, 11, 13, 'base'], [8, 11, 13, 'shade'], [9, 12, 13, 'shade']],
    fringeLeft: [[10, 12, 13, 'shade'], [11, 12, 12, 'deep']],
    nape: [[8, 0], [9, 0], [10, 0], [11, 1], [12, 2], [13, 3]],
    lock: { to: 12, inner: 'base' },
  },
  behind: ['bbmbbbmbbbmmd.', 'bbbmbbmbbbmmA.', 'mbbmbbbmbmbAe.', '.bmbbmbbmmtAA.', '.dmbbmbmdtAhA.', '..dmdmdtttAt..', '.....tttt.....'],
};
