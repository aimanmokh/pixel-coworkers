import { mod, noise, rnd } from '../pixels';
import { tip, type HairPoint, type HairStyle, type LockPoint } from './style';

const JUT = [0, 0.9, 0, 0.5] as const;

function edge(p: LockPoint): number {
  if (p.off < 1) return 7.6 + tip(p.across, 1.7);
  return (p.off < 1.8 ? 10 : 11.6) + tip(p.across, 2);
}

/** Curls: scattered light and dark dabs instead of locks. */
function curls(p: HairPoint): number {
  const [a, b, m, d] = p.colours;
  const q = noise(rnd(p.f * 4.5), p.y);
  if (p.u > 0.7 || p.y >= p.edge - 0.5) return q > 0.35 ? m : d;
  if (p.depth >= 2 && p.depth <= 4 && q > 0.5 && p.u < 0.4) return a;
  if (q < 0.17) return m;
  return q > 0.9 && p.u < 0.4 ? a : b;
}

/** A round cloud of curls. */
export const CURLY: HairStyle = {
  sexes: 'both',
  standsFor: ['curly'],
  loose: { ends: { from: 7, to: 9, reach: 0.45, last: 10 } },
  locks: 13,
  widths: [0, 3.2, 4.9, 5.8, 6.3, 6.5, 6.6, 6.6, 6.5, 6.3, 6, 5.6, 5, 4.2, 3.2],
  edge,
  jut: (p, y) => JUT[mod(y + p.lock, 4)]!,
  texture: curls,
  earsBehind: { y: 11, straight: false },
  side: {
    fringe: [[4, 11, 12, 'base'], [5, 11, 13, 'base'], [6, 11, 13, 'base'], [7, 11, 13, 'shade'], [8, 11, 12, 'shade']],
    nape: [[8, 0], [9, 0], [10, 1], [11, 1], [12, 2], [13, 4]],
    lock: { to: 10, inner: 'shade' },
  },
  behind: ['bmbabbmbbabmd.', 'bbbmbabbmbbdA.', 'mbabbbmbbmbAe.', 'dbbmbbabbmtAA.', '.dmbbmbbmdAhA.', '..dmdbmdttAt..', '....dtttt.....'],
};
