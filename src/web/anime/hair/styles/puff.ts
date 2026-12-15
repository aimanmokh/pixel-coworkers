import type { HairStyle } from '../style';

/** An afro puff behind a headband. */
export const PUFF: HairStyle = {
  sexes: 'f',
  standsFor: ['curly', 'bun'],
  headset: false,
  locks: 16,
  widths: [0, 0, 0, 3.6, 4.9, 5.4, 5.6, 5.6, 5.4, 5.1, 4.7, 4.2],
  line: [
    { to: 0.5, row: 7.5 },
    { to: 0.9, row: 8.2 },
    { to: 1.2, row: 10.6 },
    { to: 1.9, row: 8.8 },
    { row: 10.6 },
  ],
  shade: 'pull',
  ears: 'clear',
  sideFringe: { 7: 9, 8: 8, 9: 8, 10: 8, 11: 8, 12: 7, 13: 7 },
  side: {
    fringe: [[5, 11, 11, 'base'], [6, 11, 11, 'base'], [7, 11, 11, 'shade']],
    nape: [[8, 2], [9, 2], [10, 3], [11, 4]],
    lock: { to: 10 },
  },
  behind: ['.bbmbbmbbmmmd.', '..bbmbbmbAtmA.', '...mbmbbmAtAe.', '....mmmmttAA..', '.....ttttAhA..', '.....ttttAt...', '.....tttt.....'],
  parts: [
    { kind: 'band', y: 4, reach: 1.75 },
    { kind: 'ball', at: Math.PI, out: 2.2, y: 4, wide: 7, high: 5.3, base: 10, shade: 'curl', bumps: [11, 0.06] },
  ],
};
