import type { HeadView } from './head-view';
import { rgb } from './pixels';
import type { AnimeMood } from './types';

/** The little anime sign beside the head: a sweat drop, a Z, a question mark. */

interface Icon {
  readonly art: readonly string[];
  readonly x: number;
  readonly y: number;
}

const ICONS: Readonly<Partial<Record<AnimeMood, Icon>>> = {
  surprised: { art: ['rr', 'rr', 'rr', '..', 'rr'], x: 14, y: -5 },
  angry: { art: ['r.r', 'rrr', '.r.', 'rrr', 'r.r'], x: 13, y: -3 },
  worried: { art: ['.w.', 'www', 'www', '.w.'], x: 14, y: -1 },
  sleep: { art: ['zzzz', '..z.', '.z..', 'zzzz'], x: 14, y: -4 },
  think: { art: ['g.g.g', 'g.g.g'], x: 14, y: -3 },
  love: { art: ['pp.pp', 'ppppp', '.ppp.', '..p..'], x: 13, y: -4 },
  no: { art: ['r..r', '.rr.', '.rr.', 'r..r'], x: 14, y: -4 },
  yes: { art: ['....v', 'v..v.', '.vv..'], x: 14, y: -3 },
  huh: { art: ['bbb', '..b', '.b.', '...', '.b.'], x: 14, y: -5 },
  excited: { art: ['.y.', 'yyy', '.y.'], x: 14, y: -3 },
  laugh: { art: ['n..', '.n.', '...', 'nn.'], x: 14, y: -2 },
};
const INKS: Readonly<Record<string, number>> = {
  r: rgb('ff5d5d'), w: rgb('a8e0ff'), z: rgb('9fc2ff'), g: rgb('e8ecf5'), p: rgb('ff7a9c'), y: rgb('ffe066'), n: rgb('ffd45e'), v: rgb('6fe08a'), b: rgb('9fc2ff'),
};

export function moodIcon(v: HeadView, mood: AnimeMood): void {
  const icon = ICONS[mood];
  icon?.art.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] !== '.') v.paint(icon.x + i, icon.y + j, INKS[row[i]!]!);
  });
}
