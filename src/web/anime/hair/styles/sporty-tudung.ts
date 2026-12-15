import type { HairStyle } from '../style';

/** A snug slip-on tudung with a flat hem. */
export const SPORTY_TUDUNG: HairStyle = {
  sexes: 'f',
  standsFor: ['tudung'],
  scarf: true,
  locks: 12,
  widths: [0, 0, 3.4, 4.7, 5.2, 5.5, 5.6, 5.6, 5.6, 5.5, 5.4, 5.3, 5.2, 5, 4.6, 4.4],
  line: [
    { to: 1.0, row: 8 },
    { row: 15.4 },
  ],
  shade: 'sport',
  chin: [15, 10, 9],
};
