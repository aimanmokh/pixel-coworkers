import type { HairStyle } from '../style';

/** A round cloud of curls. */
export const CURLY: HairStyle = {
  sexes: 'm',
  standsFor: ['curly'],
  cap: true,
  loose: { ends: { from: 7, to: 9, reach: 0.45, last: 10 } },
  locks: 13,
  widths: [0, 3.2, 4.9, 5.8, 6.3, 6.5, 6.6, 6.6, 6.5, 6.3, 6, 5.6, 5, 4.2, 3.2],
  line: [
    { to: 1, row: 7.6, tip: 1.7 },
    { to: 1.8, row: 10, tip: 2 },
    { row: 11.6, tip: 2 },
  ],
  ripple: [0, 0.9, 0, 0.5],
  neck: 12,
  shade: 'curl',
  earsLow: true,
  side: {
    fringe: [[4, 11, 12, 'base'], [5, 11, 13, 'base'], [6, 11, 13, 'base'], [7, 11, 13, 'shade'], [8, 11, 12, 'shade']],
    nape: [[8, 0], [9, 0], [10, 1], [11, 1], [12, 2], [13, 4]],
    lock: { to: 10, inner: 'shade' },
  },
  behind: ['bmbabbmbbabmd.', 'bbbmbabbmbbdA.', 'mbabbbmbbmbAe.', 'dbbmbbabbmtAA.', '.dmbbmbbmdAhA.', '..dmdbmdttAt..', '....dtttt.....'],
};
