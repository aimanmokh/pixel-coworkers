import type { HairStyle } from '../style';

/** Standing up and pointed all round. */
export const SPIKY: HairStyle = {
  sexes: 'm',
  standsFor: ['buzz', 'swept'],
  loose: { ends: { from: 7, to: 9, reach: 0.45, last: 10 } },
  locks: 15,
  widths: [2.2, 3.8, 4.7, 5.2, 5.5, 5.7, 5.8, 5.8, 5.6, 5.3, 5, 4.6, 4, 3],
  line: [
    { to: 1, row: 7.2, tip: 1.8 },
    { to: 1.8, row: 8, tip: 1.8 },
    { to: 2.3, row: 10, tip: 1.6 },
    { row: 11, tip: 1.9 },
  ],
  jut: { 3: 0.7, 5: 1, 6: 0.5, 7: 0.9 },
  neck: 12,
  shade: 'lock',
  whorl: true,
  ears: 'under',
  spikes: [[0.2, 0.6, 1.5, 1.0], [1.5, 2.6, 0.6, 0.7], [-1.5, 2.6, 0.6, -0.3], [2.9, 2.6, 0.5, -0.4]],
  side: {
    fringe: [[2, 10, 12, 'base'], [3, 10, 13, 'base'], [4, 11, 13, 'base'], [5, 11, 13, 'base'], [6, 11, 13, 'base'], [7, 11, 13, 'shade'], [8, 11, 12, 'shade']],
    nape: [[7, 1], [8, 1], [9, 1], [10, 2], [11, 2], [12, 3], [13, 4]],
    napeDark: 10,
    lock: { to: 9 },
  },
  behind: ['.bbmbbbmbbmmd.', '..mbmmbmmAtdA.', '..dmdmdmdAtAe.', '...dmdmdmttAA.', '....dmdmttAhA.', '.....tttttAt..', '.....tttt.....'],
};
