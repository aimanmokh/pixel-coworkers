import { TILE, type Dir } from '../core/office';
import type { ReactionFace } from '../core/mood';
import type { Tile } from '../core/path';
import type { Arms } from './person';

/** Small shared pieces of a person's body logic: tile keys, the four neighbours, where feet stand. */

export interface Reaction {
  readonly arms: Arms;
  readonly until: number;
  readonly bounce: boolean;
  readonly bow?: boolean;
  readonly face?: ReactionFace;
}

export const key = (t: Tile): string => `${t.x},${t.y}`;

/** Offsets to the four neighbouring tiles, with the way you face to look back at this one. */
export const NEIGHBOURS: ReadonlyArray<readonly [number, number, Dir]> = [
  [-1, 0, 'right'],
  [1, 0, 'left'],
  [0, 1, 'up'],
  [0, -1, 'down'],
];

/** The world point a person stands on in tile `t`. */
export const feet = (t: Tile): { x: number; y: number } => ({ x: t.x * TILE + 8, y: t.y * TILE + 14 });
