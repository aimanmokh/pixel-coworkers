import type { HairStyle } from '../style';

/** Cropped close, fading to the skin at the sides. */
export const CREW: HairStyle = {
  sexes: 'm',
  standsFor: ['buzz', 'short'],
  cap: true,
  locks: 17,
  widths: [0, 0, 4.2, 4.9, 5.1, 5.2, 5.2, 5.1, 5, 4.8, 4.6, 4.3, 3.8],
  line: [
    { to: 0.5, row: 7.5 },
    { to: 0.9, row: 7.2 },
    { to: 1.2, row: 9 },
    { to: 1.9, row: 9 },
    { row: 11.6 },
  ],
  shade: 'crop',
  fade: { from: 0.95, rows: { 7: 0.25, 8: 0.4, 9: 0.5, 10: 0.6, 11: 0.7, 12: 0.78 } },
  ears: 'clear',
  sideFringe: { 7: 7, 8: 7, 9: 7, 10: 7, 11: 7, 12: 7, 13: 7 },
  side: {
    fringe: [],
    nape: [],
    lock: { to: 8 },
  },
  behind: ['..ffffffffffA.', '..fffffffAtfA.', '..fffffffAtAe.', '...fffffttAA..', '....ffttttAhA.', '.....ttttAt...', '.....tttt.....'],
};
