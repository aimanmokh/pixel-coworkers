import type { HairStyle } from '../style';

/** Long waves, clipped back with a barrette. */
export const WAVES: HairStyle = {
  sexes: 'f',
  standsFor: ['long', 'curly'],
  cap: true,
  loose: { ends: { from: 9, to: 18, reach: 1, lifts: true } },
  locks: 11,
  widths: [0, 0, 3.8, 5, 5.7, 6, 6.1, 6.2, 6.3, 6.5, 6.7, 6.8, 6.9, 7, 7.1, 7.3, 7.4, 7.2, 6.6, 5.2],
  line: [
    { to: 0.12, row: 7 },
    { to: 0.5, row: 8, tip: 0.8 },
    { to: 0.85, row: 9.4, tip: 1.2 },
    { to: 1.2, row: 16.4, tip: 1.6 },
    { row: 17, tip: 2.4 },
  ],
  jut: { 9: 0.5, 10: 0.9, 14: 0.6, 15: 1, 16: 0.4 },
  shade: 'wave',
  sideFringe: { 7: 14, 8: 12, 9: 10, 10: 8, 11: 8, 12: 8, 13: 8 },
  side: {
    fringe: [[4, 11, 12, 'base'], [5, 11, 12, 'base'], [6, 11, 13, 'base'], [7, 12, 13, 'base'], [8, 12, 13, 'shade']],
    nape: [],
    lock: { to: 16, inner: 'base' },
  },
  hangsBehind: true,
  parts: [
    { kind: 'badge', at: Math.PI, out: 5.8, wide: [[-2, 6, 'ffe79a'], [-1, 6, 'ffd45e'], [0, 6, 'ffd45e'], [1, 6, 'ffd45e'], [2, 6, 'e0a93a'], [3, 6, 'e0a93a'], [-1, 7, 'b98322'], [0, 7, 'b98322'], [1, 7, 'b98322'], [2, 7, 'b98322']], thin: [[0, 6, 'ffd45e'], [0, 7, 'b98322']] },
  ],
};
