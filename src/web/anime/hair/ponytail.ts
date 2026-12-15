import { CX, glow, rgb, rnd } from '../pixels';
import type { HeadView } from '../head-view';
import { swayAt, tip, type HairColours, type HairStyle, type LockPoint, type Loose } from './style';

function edge(p: LockPoint): number {
  if (p.off < 0.14) return 7;
  if (p.off < 0.9) return 7.5 + tip(p.across, 1.6) + (p.off > 0.6 ? 0.6 : 0);
  if (p.off < 1.3) return p.across < 0.7 ? 14 : 11;
  return p.off < 2.1 ? 10 + tip(p.across, 1.5) : 10.4 + tip(p.across, 1.4);
}

const TAIL_HALF = [1.2, 2, 2.4, 2.5, 2.5, 2.4, 2.4, 2.2, 2.2, 2, 2, 1.8, 1.6, 1.4, 1.2, 1, 0.8, 0.5, 0.3] as const;
/** Below this row a lifted tail is a row shorter. */
const TAIL_BEND = 10;
const GOLD = rgb('ffd45e');
const GOLD_LIGHT = rgb('ffe79a');
const GOLD_MID = rgb('e0a93a');
const GOLD_DARK = rgb('b98322');

function tailPixel(r: number, y: number, [a, b, m]: HairColours): number {
  if ((y === 4 || y === 5) && r > -0.7 && r < 0.2) return glow(a);
  if (r < -0.45 && y < 14) return a;
  return r > 0.4 || y > 14 ? m : b;
}

const TAIL: Loose = { from: 3, to: 18, reach: 1.25, lifts: true };

/** A high ponytail with a ribbon, swinging behind the walk. */
export function tail(v: HeadView): void {
  const behind = v.cos > 0.05;
  const sway = 0.5 * Math.sin(v.swing);
  for (let y = behind ? 0 : 1; y < 19 - v.hairLift; y++) {
    const half = TAIL_HALF[v.hairLift > 0 && y > TAIL_BEND ? y + 1 : y]!;
    const middle = CX - (3.6 + Math.min(2.6, y * 0.9) - Math.max(0, y - 9) * 0.12) * v.sin + sway * (y / 9) + swayAt(TAIL, y, v.hairSway);
    for (let x = -4; x < 18; x++) {
      const r = (x - middle) / Math.max(half, 0.5);
      if (Math.abs(r) > 1.05) continue;
      const colour = tailPixel(r, y, v.colours.hair);
      if (!behind || y + v.drop < 0) v.paint(x, y, colour);
      else v.hang(x, y, colour);
    }
  }
  ribbon(v, rnd(CX - 3.6 * v.sin - 0.5), !behind || Math.abs(v.sin) > 0.5);
}

function ribbon(v: HeadView, x: number, small: boolean): void {
  const band = small ? [GOLD, GOLD, GOLD_MID] : [GOLD, GOLD_LIGHT, GOLD_MID, GOLD_MID, GOLD, GOLD_MID];
  const from = small ? x - 1 : x - 2;
  band.forEach((colour, i) => v.paint(from + i, 1, colour));
  v.paint(from, 2, GOLD_MID);
  v.paint(from + band.length - 1, 2, small ? GOLD_MID : GOLD_DARK);
}

/** A parted fringe with locks to the chin, tied up high. */
export const PONYTAIL: HairStyle = {
  sexes: 'f',
  standsFor: ['ponytail', 'bun', 'swept', 'buzz'],
  loose: { ends: { from: 10, to: 14, reach: 0.45 }, tail: TAIL },
  locks: 14,
  widths: [0, 0, 3.6, 4.8, 5.4, 5.7, 5.9, 5.9, 5.9, 5.8, 5.6, 5.4, 5.2, 5, 4.6],
  edge,
  jut: (p, y) => (p.off > 1.3 ? (y === 9 ? 0.6 : y === 10 ? 0.9 : 0) : 0),
  ears: true,
  earsBehind: { y: 10, straight: true },
  side: {
    fringe: [[4, 11, 12, 'base'], [5, 11, 12, 'base'], [6, 11, 12, 'base'], [7, 11, 13, 'base'], [8, 11, 12, 'shade'], [9, 12, 12, 'shade']],
    nape: [[8, 4], [9, 4], [10, 4], [11, 4], [12, 5]],
    lock: { to: 14, inner: 'base' },
  },
  behind: ['.bbmbbmbbbbmd.', '..bmbbmbbAtmA.', '...bmbbmbAtAe.', '....bmbmbttAA.', '.....mtttmAhA.', '.....ttttmtt..', '.....ttttm....'],
  swings: true,
  parts: [tail],
};
