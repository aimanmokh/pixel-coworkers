import { tip, type HairStyle, type LockPoint } from './style';

const JUT: Readonly<Record<number, number>> = { 3: 0.7, 5: 1, 6: 0.5, 7: 0.9 };

function edge(p: LockPoint): number {
  if (p.off < 1) return 7.2 + tip(p.across, 1.8);
  if (p.off < 1.8) return 8 + tip(p.across, 1.8);
  return p.off < 2.3 ? 10 + tip(p.across, 1.6) : 11 + tip(p.across, 1.9);
}

/** Standing up and pointed all round. */
export const SPIKY: HairStyle = {
  sexes: 'm',
  standsFor: ['buzz', 'swept', 'bald'],
  loose: { ends: { from: 7, to: 9, reach: 0.45, last: 10 } },
  locks: 15,
  widths: [2.2, 3.8, 4.7, 5.2, 5.5, 5.7, 5.8, 5.8, 5.6, 5.3, 5, 4.6, 4, 3],
  edge,
  jut: (_, y) => JUT[y] ?? 0,
  spikes: [[0.2, 0.6, 1.5, 1], [1.5, 2.6, 0.6, 0.7], [-1.5, 2.6, 0.6, -0.3], [2.9, 2.6, 0.5, -0.4]],
  whorl: true,
  ears: true,
  earsBehind: { y: 10, straight: true },
  side: {
    fringe: [[2, 10, 12, 'base'], [3, 10, 13, 'base'], [4, 11, 13, 'base'], [5, 11, 13, 'base'], [6, 11, 13, 'base'], [7, 11, 13, 'shade'], [8, 11, 12, 'shade']],
    nape: [[7, 1], [8, 1], [9, 1], [10, 2], [11, 2], [12, 3], [13, 4]],
    napeDark: 10,
    lock: { to: 9 },
  },
  behind: ['.bbmbbbmbbmmd.', '..mbmmbmmAtdA.', '..dmdmdmdAtAe.', '...dmdmdmttAA.', '....dmdmttAhA.', '.....tttttAt..', '.....tttt.....'],
};
