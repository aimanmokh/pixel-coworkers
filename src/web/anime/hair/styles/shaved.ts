import type { HairStyle } from '../style';

/** A shaved head and a full beard. */
export const SHAVED: HairStyle = {
  sexes: 'm',
  standsFor: ['bald'],
  cap: true,
  locks: 12,
  widths: [0, 0, 3.2, 4.4, 5, 5.2, 5.3, 5.3, 5.2, 5, 4.8, 4.5, 4],
  line: [
    { to: 1.05, row: 8 },
    { to: 1.9, row: 9.5 },
    { row: 12.5 },
  ],
  shade: 'skin',
  ears: 'clear',
  sideFringe: { 7: 9, 8: 9, 9: 9, 10: 9, 11: 9, 12: 9, 13: 9 },
  side: {
    fringe: [],
    nape: [],
  },
  behind: ['..bbbbbbbbbbb.', '..bbbbbbbAtbA.', '..mbbbbbbAtAe.', '...mbbbbttAA..', '....mtttttAhA.', '.....ttttAt...', '.....tttt.....'],
  beard: 'full',
};
