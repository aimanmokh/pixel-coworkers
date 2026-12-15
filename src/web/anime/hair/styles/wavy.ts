import type { HairStyle } from '../style';

/** Loose waves to the jaw. */
export const WAVY: HairStyle = {
  sexes: 'm',
  standsFor: ['long', 'bob'],
  cap: true,
  loose: { ends: { from: 8, to: 14, reach: 0.6 } },
  locks: 11,
  widths: [0, 3, 4.7, 5.7, 6.1, 6.2, 6.2, 6.3, 6.4, 6.4, 6.5, 6.6, 6.6, 6.3, 5.4, 4],
  line: [
    { to: 0.12, row: 7 },
    { to: 0.55, row: 8, tip: 1.2 },
    { to: 0.85, row: 9, tip: 1.6 },
    { to: 1.4, row: 13, tip: 1 },
    { row: 13.4, tip: 1.8 },
  ],
  jut: { 7: 0.5, 8: 0.8, 11: 0.5, 12: 1, 13: 1.2 },
  shade: 'wave',
  sideFringe: { 7: 10, 8: 11, 9: 10, 10: 8, 11: 8, 12: 8, 13: 8 },
  side: {
    fringe: [[3, 11, 11, 'base'], [4, 11, 12, 'base'], [5, 11, 13, 'base'], [6, 12, 13, 'base'], [7, 12, 13, 'shade'], [8, 12, 13, 'shade']],
    nape: [[8, 0], [9, 0], [10, 0], [11, 0], [12, 0], [13, 0], [14, 1]],
    napeDark: 14,
    lock: { to: 13, inner: 'base' },
  },
  behind: ['bbmbbbmbbbmbm.', 'bbbmbbbmbbbmm.', 'bbbmbbbmbbmbe.', 'bbmbbbmbbbmAA.', 'mbbmbbbmbbdhA.', 'mbmbbmbbmdAt..', '.mdmbmdmdt....'],
};
