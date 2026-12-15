import type { HairStyle } from '../style';

/** A parted fringe with locks to the chin, tied up high. */
export const PONYTAIL: HairStyle = {
  sexes: 'f',
  standsFor: ['ponytail', 'bun'],
  loose: { ends: { from: 10, to: 14, reach: 0.45 }, tail: { from: 3, to: 18, reach: 1.25, lifts: true } },
  locks: 14,
  widths: [0, 0, 3.6, 4.8, 5.4, 5.7, 5.9, 5.9, 5.9, 5.8, 5.6, 5.4, 5.2, 5, 4.6],
  line: [
    { to: 0.14, row: 7 },
    { to: 0.6000000001, row: 7.5, tip: 1.6 },
    { to: 0.9, row: 8.1, tip: 1.6 },
    { to: 1.3, row: 14, notch: [0.7, 3] },
    { to: 2.1, row: 10, tip: 1.5 },
    { row: 10.4, tip: 1.4 },
  ],
  jut: { 9: 0.6, 10: 0.9 },
  jutBehind: 1.3,
  neck: 12,
  shade: 'lock',
  ears: 'under',
  side: {
    fringe: [[4, 11, 12, 'base'], [5, 11, 12, 'base'], [6, 11, 12, 'base'], [7, 11, 13, 'base'], [8, 11, 12, 'shade'], [9, 12, 12, 'shade']],
    nape: [[8, 4], [9, 4], [10, 4], [11, 4], [12, 5]],
    lock: { to: 14, inner: 'base' },
  },
  behind: ['.bbmbbmbbbbmd.', '..bmbbmbbAtmA.', '...bmbbmbAtAe.', '....bmbmbttAA.', '.....mtttmAhA.', '.....ttttmtt..', '.....ttttm....'],
  parts: [
    { kind: 'ponytail' },
  ],
};
