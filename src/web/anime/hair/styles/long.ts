import type { HairStyle } from '../style';

/** Long and straight past the shoulders, with a full fringe and sometimes a bow. */
export const LONG: HairStyle = {
  sexes: 'f',
  standsFor: ['long'],
  cap: true,
  loose: { ends: { from: 9, to: 17, reach: 1, lifts: true } },
  locks: 15,
  widths: [0, 0, 3.7, 4.9, 5.6, 5.9, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6],
  line: [
    { to: 0.2, row: 9.6 },
    { to: 0.9, row: 7.7, tip: 1.7 },
    { to: 1.35, row: 16, notch: [0.6000001, 2] },
    { row: 14.5, tip: 2.2, slope: [2, 2.2807017543859653] },
  ],
  jut: { 15: 0.5, 16: 1, 17: 1.3 },
  neck: 12,
  shade: 'lock',
  spikes: [[0.4, 0.8, 1.8, 1.4]],
  side: {
    fringe: [[4, 11, 12, 'base'], [5, 11, 12, 'base'], [6, 11, 13, 'base'], [7, 11, 13, 'base'], [8, 11, 13, 'shade'], [9, 12, 12, 'shade']],
    nape: [],
    lock: { to: 15, inner: 'base' },
  },
  parts: [
    { kind: 'badge', extra: 'bow', at: Math.PI, out: 5.6, wide: [[-2, 5, 'ff92a6'], [-1, 5, 'e8607c'], [2, 5, 'e8607c'], [3, 5, 'c03e5e'], [-2, 6, 'e8607c'], [-1, 6, 'e8607c'], [0, 6, 'a52f4e'], [1, 6, 'a52f4e'], [2, 6, 'e8607c'], [3, 6, 'c03e5e'], [-2, 7, 'c03e5e'], [3, 7, 'c03e5e'], [0, 7, 'e8607c'], [1, 7, 'c03e5e'], [-1, 8, 'c03e5e'], [2, 8, 'a52f4e']], thin: [[0, 6, 'e8607c'], [0, 7, 'c03e5e'], [0, 5, 'ff92a6'], [1, 6, 'c03e5e']] },
  ],
};
