import type { HairStyle } from '../style';

/** A loose bun with strands slipping out. */
export const MESSY_BUN: HairStyle = {
  sexes: 'f',
  standsFor: ['bun'],
  headset: false,
  loose: { ends: { from: 10, to: 13, reach: 0.45 } },
  locks: 14,
  widths: [0, 0, 0, 3.9, 5.1, 5.6, 5.8, 5.8, 5.7, 5.5, 5.2, 4.8, 4.2],
  line: [
    { to: 0.15, row: 7.4 },
    { to: 0.8, row: 8, tip: 1.4 },
    { to: 1.2, row: 12.6, notch: [0.5, 3] },
    { to: 1.9, row: 9.6, tip: 1 },
    { row: 10.6, tip: 1.2 },
  ],
  shade: 'lock',
  ears: 'under',
  sideFringe: { 7: 12, 8: 10, 9: 9, 10: 9, 11: 8, 12: 8, 13: 8 },
  side: {
    fringe: [[4, 11, 11, 'base'], [5, 11, 12, 'base'], [6, 11, 12, 'base'], [7, 11, 13, 'base'], [8, 12, 13, 'shade']],
    nape: [[8, 2], [9, 2], [10, 3], [11, 4]],
    lock: { to: 12 },
  },
  behind: ['.bbmbbmbbbbmd.', '..bmbbmbbAtmA.', '...mbmbbmAtAe.', '....dmbmtttAA.', '.....tttttAhA.', '.....ttttAt...', '.....tttt.....'],
  parts: [
    { kind: 'ball', at: Math.PI, out: 3.6, y: 1.9, wide: 3.3, high: 2.4, base: 3, shade: 'coil', tie: 1.3 },
    { kind: 'ball', at: 2.35, out: 4.8, y: 2.6, wide: 1.9, high: 1.6, base: 4, shade: 'coil' },
    { kind: 'wisps', strands: [[0.98, 5.2, 12, 'shade'], [0.98, 5.2, 13, 'shade'], [-1.02, 5.2, 12, 'base'], [2.6, 4, 11, 'base'], [2.6, 4, 12, 'shade'], [2.6, 4, 13, 'deep'], [-2.75, 3.4, 11, 'base'], [-2.75, 3.4, 12, 'shade'], [-2.1, 4.6, 11, 'base'], [-2.1, 4.6, 12, 'shade']] },
  ],
};
