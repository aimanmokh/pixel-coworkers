import type { HairStyle } from '../style';

/** Combed over from a side part, with clipped sides. */
export const NEAT: HairStyle = {
  sexes: 'm',
  standsFor: ['short', 'swept'],
  cap: true,
  locks: 12,
  widths: [0, 0, 4.2, 5.2, 5.6, 5.7, 5.7, 5.6, 5.4, 5.1, 4.9, 4.6, 4],
  line: [
    { to: 0.35, row: 8.6 },
    { to: 0.75, row: 8.4 },
    { to: 1.1, row: 7.6 },
    { to: 1.9, row: 9.4 },
    { row: 11.4, tip: 0.6 },
  ],
  lineLeft: [
    { to: 0.35, row: 8.2 },
    { to: 0.6, row: 7.4 },
    { to: 1.1, row: 7 },
    { to: 1.9, row: 9.4 },
    { row: 11.4, tip: 0.6 },
  ],
  shade: 'pull',
  fade: { from: 1.15, rows: { 9: 0.3, 10: 0.42, 11: 0.55, 12: 0.65 } },
  parting: -0.62,
  ears: 'clear',
  lumps: [[0.6, 1.8, 2.2, 3.5, 2.6]],
  sideFringe: { 7: 8, 8: 8, 9: 8, 10: 8, 11: 8, 12: 8, 13: 7 },
  side: {
    fringe: [[2, 10, 11, 'base'], [3, 11, 12, 'base'], [4, 11, 12, 'base'], [5, 11, 12, 'base'], [6, 11, 12, 'base'], [7, 11, 12, 'shade']],
    nape: [],
    lock: { to: 9 },
  },
  behind: ['.bbbbmbbbbmmd.', '.mffffffmAtmA.', '..fffffffAtAe.', '..ffffffttAA..', '...ffftttAhA..', '.....ttttAt...', '.....tttt.....'],
};
