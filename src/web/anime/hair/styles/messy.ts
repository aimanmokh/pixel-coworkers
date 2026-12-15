import type { HairStyle } from '../style';

/** Short and tousled: a long pointed fringe with one lock between the eyes. */
export const MESSY: HairStyle = {
  sexes: 'm',
  standsFor: ['short', 'swept'],
  cap: true,
  loose: { ends: { from: 7, to: 9, reach: 0.45, last: 10 } },
  locks: 15,
  widths: [0, 2.8, 4.5, 5.4, 5.9, 6, 6, 6, 5.9, 5.7, 5.4, 5.1, 4.6, 3.9, 2.8],
  line: [
    { to: 0.16, row: 10 },
    { to: 0.95, row: 7.5, tip: 1.6, ragged: 0.6 },
    { to: 1.35, row: 11, notch: [0.6, 2] },
    { to: 2.1, row: 10, tip: 1.8 },
    { row: 11.3, tip: 2.2 },
  ],
  jut: { 7: 0.6, 8: 1.2, 9: 1.6, 4: [0.4, 0.5] },
  neck: 12,
  shade: 'lock',
  whorl: true,
  ears: 'under',
  spikes: [[0.2, 0.8, 1.1, 0.8], [1.3, 3, 0.5, 0.5], [-1.4, 3, 0.4, -0.4], [2.9, 2, 0.6, 0]],
  side: {
    fringe: [[4, 11, 12, 'base'], [5, 11, 13, 'base'], [6, 11, 13, 'base'], [7, 11, 13, 'base'], [8, 11, 13, 'shade'], [9, 12, 12, 'shade']],
    nape: [[8, 1], [9, 1], [10, 1], [11, 2], [12, 3], [13, 4]],
    lock: { to: 10, inner: 'shade' },
  },
  behind: ['.bbmbbbmbbmmd.', '.bmbbmbbmAtmA.', '.dbmbbmbmAtAe.', '..dmbmbbmttAA.', '...dmbmdmtAhA.', '....dmdtttAt..', '.....tttt.....'],
};
