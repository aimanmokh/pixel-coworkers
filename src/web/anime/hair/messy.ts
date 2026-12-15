import { lockNoise, tip, type HairStyle, type LockPoint } from './style';

const JUT: Readonly<Record<number, number>> = { 7: 0.6, 8: 1.2, 9: 1.6 };

function edge(p: LockPoint): number {
  if (p.off < 0.16) return 10;
  if (p.off < 0.95) return 7.5 + tip(p.across, 1.6 + lockNoise(p, 5) * 0.6);
  if (p.off < 1.35) return p.across < 0.6 ? 11 : 9;
  return p.off < 2.1 ? 10 + tip(p.across, 1.8) : 11.3 + tip(p.across, 2.2);
}

/** Short and tousled: a long pointed fringe with one lock between the eyes. */
export const MESSY: HairStyle = {
  sexes: 'both',
  standsFor: ['short', 'swept', 'bob'],
  loose: { ends: { from: 7, to: 9, reach: 0.45, last: 10 } },
  locks: 15,
  widths: [0, 2.8, 4.5, 5.4, 5.9, 6, 6, 6, 5.9, 5.7, 5.4, 5.1, 4.6, 3.9, 2.8],
  edge,
  jut: (p, y) => (y === 4 ? (lockNoise(p, 9) > 0.4 ? 0.5 : 0) : JUT[y] ?? 0),
  spikes: [[0.2, 0.8, 1.1, 0.8], [1.3, 3, 0.5, 0.5], [-1.4, 3, 0.4, -0.4], [2.9, 2, 0.6, 0]],
  whorl: true,
  ears: true,
  earsBehind: { y: 10, straight: true },
  side: {
    fringe: [[4, 11, 12, 'base'], [5, 11, 13, 'base'], [6, 11, 13, 'base'], [7, 11, 13, 'base'], [8, 11, 13, 'shade'], [9, 12, 12, 'shade']],
    nape: [[8, 1], [9, 1], [10, 1], [11, 2], [12, 3], [13, 4]],
    lock: { to: 10, inner: 'shade' },
  },
  behind: ['.bbmbbbmbbmmd.', '.bmbbmbbmAtmA.', '.dbmbbmbmAtAe.', '..dmbmbbmttAA.', '...dmbmdmtAhA.', '....dmdtttAt..', '.....tttt.....'],
};
