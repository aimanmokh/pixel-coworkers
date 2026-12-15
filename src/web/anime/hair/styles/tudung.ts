import type { HairStyle } from '../style';

/** The headscarf. */
export const TUDUNG: HairStyle = {
  sexes: 'f',
  standsFor: ['tudung'],
  scarf: true,
  loose: { ends: { from: 11, to: 16, reach: 1 } },
  locks: 12,
  widths: [0, 0, 3.6, 4.9, 5.6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 5.8, 5.5, 5],
  line: [
    { to: 0.95, row: 8 },
    { to: 1.5, row: 17, slope: [2.1, 2.1153846153846154] },
    { row: 16, slope: [2.1, 2.1153846153846154] },
  ],
  neck: 12,
  shade: 'cloth',
  chin: [16, 11, 10],
};
