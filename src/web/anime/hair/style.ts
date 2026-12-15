import type { Hair } from '../../people/look';
import type { HeadView } from '../head-view';
import { mod, noise } from '../pixels';

/**
 * What one hairstyle is made of. The drawing code knows no style by name: a new one is a file
 * exporting a HairStyle plus its line in registry.ts. Directions round the head are in radians
 * (0 at the face, PI at the back), rows count down from the crown, and side and back views are
 * drawn facing right.
 */

/** Shine, base, shade, deep. */
export type HairColours = HeadView['colours']['hair'];

/** One direction round the head, with the lock it falls in. */
export interface LockPoint {
  readonly f: number;
  /** |f|. */
  readonly off: number;
  readonly lock: number;
  /** How far across the lock, 0 to 1. */
  readonly across: number;
  readonly seed: number;
}

/** One visible hair pixel. */
export interface HairPoint extends LockPoint {
  readonly x: number;
  readonly y: number;
  /** Across the head on screen, -1 to 1; the light comes from the left. */
  readonly u: number;
  /** Rows below the crown. */
  readonly depth: number;
  /** The lowest hair row here. */
  readonly edge: number;
  readonly colours: HairColours;
}

/** A spike on the crown: direction round the head, distance from the top, height and lean. */
export type Spike = readonly [f: number, out: number, height: number, lean: number];
/** A run of the fringe from the side: row, first and last column, and the colour it is filled with. */
export type SideRow = readonly [y: number, from: number, to: number, shade: 'base' | 'shade'];

/** How freely a part of the hair swings: still down to `from`, all of it at `to` and below. */
export interface Loose {
  readonly from: number;
  readonly to: number;
  /** Share of the sway the ends follow; below a half, it takes the strongest sway to move a column. */
  readonly reach: number;
  /** The lowest row that swings; none when left out. */
  readonly last?: number;
  /** The ends are thrown up a row by a landing. */
  readonly lifts?: boolean;
}

export interface HairStyle {
  /** Who it suits; looks are only given styles that suit them. */
  readonly sexes: 'm' | 'f' | 'both';
  /** The classic people's hair this can stand in for, when a look is turned into an anime one. */
  readonly standsFor: readonly Hair[];
  /** A scarf: covers the neck and ears, and takes scarf colours instead of hair colours. */
  readonly scarf?: boolean;
  /** What swings: the ends of the hair (a scarf follows the cloth's sway), and a part that hangs free. */
  readonly loose?: { readonly ends?: Loose; readonly tail?: Loose };
  /** How many pointed locks go round the head. */
  readonly locks: number;
  /** Half width of each row from the crown down; the first non-zero row is the crown. */
  readonly widths: readonly number[];
  /** Lowest hair row in a direction. */
  readonly edge: (p: LockPoint) => number;
  /** How far a lock flicks out past the round of the head on a row. */
  readonly jut?: (p: LockPoint, y: number) => number;
  /** How the hair is coloured; pointed locks with a shine ring when left out. */
  readonly texture?: (p: HairPoint) => number;
  readonly spikes?: readonly Spike[];
  /** A whorl at the crown of the back of the head. */
  readonly whorl?: boolean;
  /** Ears show past the hair from the front and the side. */
  readonly ears?: boolean;
  /** Straight from behind, the row the ears show at, and whether they show with the head dead straight. */
  readonly earsBehind?: { readonly y: number; readonly straight: boolean };
  /** From the side: the swept fringe, the back of the head (row and first column), and the lock by the ear. */
  readonly side?: {
    readonly fringe: readonly SideRow[];
    readonly nape: ReadonlyArray<readonly [y: number, from: number]>;
    /** From this row the back of the head is in the deepest colour. */
    readonly napeDark?: number;
    readonly lock?: { readonly to: number; readonly inner?: 'base' | 'shade' };
  };
  /**
   * The lower head from behind at an angle, rows 8 to 14: a b m d hair, A skin, t its shade,
   * n the nape, e the corner of the eye, h the cheek. Left out, the hair covers the neck.
   */
  readonly behind?: readonly string[];
  /** Something swings with the stride, so each step of a walk needs its own frame. */
  readonly swings?: boolean;
  /** Extra pieces over everything else: a ponytail, a bow, a bun. */
  readonly parts?: ReadonlyArray<(v: HeadView) => void>;
}

/** Columns a row swings aside: nothing at the root, most at the tip. */
export function swayAt(loose: Loose, y: number, sway: number): number {
  if (sway === 0 || y <= loose.from || y > (loose.last ?? Infinity)) return 0;
  const along = Math.min(1, (y - loose.from) / (loose.to - loose.from)) ** 1.25;
  return Math.sign(sway) * Math.floor(Math.abs(sway) * loose.reach * along + 0.5);
}

/** A lock ends in a point: longest in its middle. */
export const tip = (across: number, length: number): number => length * (1 - Math.abs(2 * across - 1));

/** A repeatable number per lock; the seed gives people with the same style their own version. */
export const lockNoise = (p: LockPoint, channel: number): number => noise(p.lock, channel + p.seed * 13);

export function lockPoint(style: HairStyle, f: number, seed: number): LockPoint {
  const turn = ((f + Math.PI) / (2 * Math.PI)) * style.locks;
  return { f, off: Math.abs(f), lock: Math.trunc(turn) % style.locks, across: mod(turn, 1), seed };
}

/** The lowest hair row, with a seeded person's fringe a little shorter or longer lock by lock. */
export function hairEdge(style: HairStyle, p: LockPoint): number {
  const fringe = p.seed !== 0 && !style.scarf && p.off >= 0.2 && p.off < 0.9;
  return style.edge(p) + (fringe ? Math.floor(lockNoise(p, 21) * 3) * 0.5 - 0.5 : 0);
}

export const crownOf = (style: HairStyle): number => style.widths.findIndex((w) => w > 0);
