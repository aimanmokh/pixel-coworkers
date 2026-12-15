import type { HairStyle } from '../style';

/** A shawl with one end draped over the shoulder. */
export const SHAWL: HairStyle = {
  sexes: 'f',
  standsFor: ['tudung'],
  scarf: true,
  loose: { ends: { from: 11, to: 16, reach: 1 }, tail: { from: 14, to: 22, reach: 1 } },
  locks: 12,
  widths: [0, 0, 3.7, 5, 5.7, 6.1, 6.2, 6.2, 6.2, 6.2, 6.2, 6.3, 6.4, 6.6, 6.9, 7.3, 7.4, 6.8],
  line: [
    { to: 0.95, row: 8 },
    { to: 1.6, row: 16.4 },
    { row: 17.9, slope: [1.6, -0.6] },
  ],
  lineLeft: [
    { to: 0.95, row: 8 },
    { row: 15.2, slope: [1.2, 0.9] },
  ],
  shade: 'drape',
  chin: [17, 11, 10],
  parts: [
    { kind: 'drape', at: 0.95, out: 5.6, top: 14, half: [2.2, 2.4, 2.5, 2.5, 2.5, 2.4, 2.4, 2.4, 2.4] },
  ],
};
