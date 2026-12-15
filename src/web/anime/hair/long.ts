import { CX, rgb, rnd } from '../pixels';
import type { HeadView } from '../head-view';
import { tip, type HairStyle, type LockPoint } from './style';

const JUT: Readonly<Record<number, number>> = { 15: 0.5, 16: 1, 17: 1.3, 18: 0.8 };

function edge(p: LockPoint): number {
  if (p.off < 0.2) return 9.6;
  if (p.off < 0.9) return 7.7 + tip(p.across, 1.7);
  if (p.off < 1.35) return 16 - (p.across > 0.6 ? 2 : 0);
  return 14.5 + tip(p.across, 2.2) + 2.6 * Math.max(0, (p.off - 2) / 1.14);
}

const ROSE = { l: rgb('ff92a6'), b: rgb('e8607c'), s: rgb('c03e5e'), d: rgb('a52f4e') } as const;
const BOW = ['lb..bs', 'bbddbs', 's.bs.s', '.s..d.'] as const;
const BOW_SIDE = ['l.', 'bs', 's.'] as const;

/** A bow tied at the back, for looks that wear one. */
function bow(v: HeadView): void {
  if (v.cos >= 0.05 || !v.look.extras.includes('bow')) return;
  const side = Math.abs(v.sin) > 0.75;
  const left = rnd(CX + 5.6 * Math.sin(Math.PI + v.angle) - 0.5) - (side ? 0 : 2);
  (side ? BOW_SIDE : BOW).forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] !== '.') v.paint(left + i, 5 + j, ROSE[row[i] as keyof typeof ROSE]);
  });
}

/** Long and straight past the shoulders, with a full fringe. */
export const LONG: HairStyle = {
  sexes: 'f',
  standsFor: ['long', 'bob', 'bald'],
  loose: { ends: { from: 9, to: 17, reach: 1, lifts: true } },
  locks: 15,
  widths: [0, 0, 3.7, 4.9, 5.6, 5.9, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 5.8, 5.2, 3.8, 2],
  edge,
  jut: (_, y) => JUT[y] ?? 0,
  spikes: [[0.4, 0.8, 1.8, 1.4]],
  side: {
    fringe: [[4, 11, 12, 'base'], [5, 11, 12, 'base'], [6, 11, 13, 'base'], [7, 11, 13, 'base'], [8, 11, 13, 'shade'], [9, 12, 12, 'shade']],
    nape: [],
    lock: { to: 15, inner: 'base' },
  },
  parts: [bow],
};
