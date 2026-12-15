import type { HairStyle } from '../style';

/** Short rope-like locs, a few with beads. */
export const LOCS: HairStyle = {
  sexes: 'm',
  standsFor: ['curly', 'ponytail'],
  loose: { ends: { from: 8, to: 13, reach: 0.6 } },
  locks: 15,
  widths: [0, 3.6, 5, 5.7, 6, 6.2, 6.3, 6.3, 6.4, 6.3, 6.3, 6.3, 6.2, 6, 5.6],
  line: [
    { to: 0.95, row: 8, notch: [0.6, 1] },
    { to: 1.9, row: 12, notch: [0.62, 2] },
    { row: 12.6, notch: [0.62, 2] },
  ],
  jut: { 10: 0.4, 11: 0.9, 12: 1.3 },
  jutBehind: 1.1,
  shade: 'locs',
  side: {
    fringe: [[3, 11, 12, 'base'], [4, 11, 12, 'base'], [5, 11, 13, 'base'], [6, 12, 13, 'shade'], [7, 11, 11, 'base'], [7, 13, 13, 'shade'], [8, 11, 11, 'shade'], [8, 13, 13, 'shine']],
    nape: [],
    lock: { to: 12, inner: 'shade' },
  },
  behind: ['***********d.', '***********dA.', '***********de.', '**********dAA.', '**********dhA.', '******tttAt...', '.....tttt.....'],
};
