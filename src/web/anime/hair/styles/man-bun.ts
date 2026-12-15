import type { HairStyle } from '../style';

/** Pulled back into a knot over clipped sides. */
export const MAN_BUN: HairStyle = {
  sexes: 'm',
  standsFor: ['bun', 'ponytail'],
  headset: false,
  locks: 16,
  widths: [0, 0, 0, 3.9, 5, 5.4, 5.6, 5.6, 5.4, 5.1, 4.8, 4.4, 3.8],
  line: [
    { to: 0.5, row: 7 },
    { to: 0.9, row: 7.5 },
    { to: 1.2, row: 9.4 },
    { to: 1.9, row: 8.6 },
    { row: 11.4 },
  ],
  shade: 'pull',
  fade: { from: 1.25, rows: { 8: 0.35, 9: 0.45, 10: 0.55, 11: 0.65, 12: 0.75 } },
  ears: 'clear',
  sideFringe: { 7: 8, 8: 8, 9: 8, 10: 7, 11: 7, 12: 7, 13: 7 },
  side: {
    fringe: [[5, 11, 11, 'base'], [6, 11, 11, 'base'], [7, 11, 11, 'shade']],
    nape: [],
    lock: { to: 9 },
  },
  behind: ['.mffffffmmmmd.', '.ffffffffAtmA.', '..fffffffAtAe.', '...fffffttAA..', '....ffttttAhA.', '.....ttttAt...', '.....tttt.....'],
  parts: [
    { kind: 'ball', at: Math.PI, out: 3.6, y: 1, wide: 2.7, high: 2.4, base: 2, shade: 'knot', tie: 1.2 },
  ],
};
