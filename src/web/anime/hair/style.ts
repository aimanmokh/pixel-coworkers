import type { Hair } from '../../people/look';
import { mod, noise } from '../pixels';

/**
 * What one hairstyle is made of: plain data, no drawing. The drawing code knows no style by name,
 * so a new one is a file in styles/ plus its line in registry.ts. Directions round the head are in
 * radians (0 at the face, positive to the right when facing us, PI at the back), rows count down
 * from the crown, and side and back views are drawn facing right.
 */

/** A step of the hair's four colours, light to dark. */
export type Tone = 'shine' | 'base' | 'shade' | 'deep';

/** The lowest hair row from one direction round to the next. */
export interface EdgeSpan {
  /** Up to this far from the face; the last span goes all the way round. */
  readonly to?: number;
  readonly row: number;
  /** How much longer a lock is in its middle than at its sides. */
  readonly tip?: number;
  /** Up to this much more tip, lock by lock. */
  readonly ragged?: number;
  /** From this share across a lock, so many rows shorter: a step between locks. */
  readonly notch?: readonly [from: number, rows: number];
  /** From this direction, rows longer per radian. */
  readonly slope?: readonly [from: number, rows: number];
}

/** A spike on the crown: direction round the head, distance from the top, height and lean. */
export type Spike = readonly [f: number, out: number, height: number, lean: number];
/** Soft volume that changes the outline: direction, distance from the middle, row, and half sizes. */
export type Lump = readonly [f: number, out: number, row: number, wide: number, high: number];
/** A run of hair from the side: row, first and last column, and its colour. */
export type SideRow = readonly [y: number, from: number, to: number, tone: Tone];
/** A pixel of a badge: column and row, and its colour. */
export type BadgePixel = readonly [x: number, y: number, colour: string];
export type Beard = 'stubble' | 'short' | 'full' | 'moustache' | 'goatee';
export type Shade = 'lock' | 'curl' | 'wave' | 'pull' | 'crop' | 'locs' | 'skin' | 'cloth' | 'drape' | 'sport';

/** A piece on or hanging from the hair. `at` is its direction, `out` its distance from the middle. */
export type HairPart =
  | { readonly kind: 'ponytail' }
  | { readonly kind: 'badge'; readonly at: number; readonly out: number; readonly wide: readonly BadgePixel[]; readonly thin: readonly BadgePixel[]; readonly extra?: 'bow' }
  | { readonly kind: 'tail' | 'braid' | 'drape'; readonly at: number; readonly out: number | readonly number[]; readonly top: number; readonly half: readonly number[] }
  | {
      readonly kind: 'ball'; readonly at: number; readonly out: number; readonly y: number; readonly wide: number; readonly high: number;
      /** From this row down, what shows past the head is in shadow. */
      readonly base: number;
      readonly shade: 'knot' | 'coil' | 'curl';
      /** Half width of the band it is tied with. */
      readonly tie?: number;
      /** How many bumps go round its edge, and how deep they are. */
      readonly bumps?: readonly [count: number, depth: number];
    }
  | { readonly kind: 'band'; readonly y: number; readonly reach: number }
  | { readonly kind: 'wisps'; readonly strands: ReadonlyArray<readonly [f: number, out: number, y: number, tone: Tone]> };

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
  readonly sexes: 'm' | 'f';
  /** The classic people's hair this can stand in for, when a look is turned into an anime one. */
  readonly standsFor: readonly Hair[];
  /** A scarf: covers the neck and ears, and takes scarf colours instead of hair colours. */
  readonly scarf?: boolean;
  /** A cap fits over it. */
  readonly cap?: boolean;
  /** False when a headset's band has no room. */
  readonly headset?: boolean;
  /** What swings: the ends of the hair, and a part that hangs free. A scarf follows the cloth's sway. */
  readonly loose?: { readonly ends?: Loose; readonly tail?: Loose };
  /** How many pointed locks go round the head. */
  readonly locks: number;
  /** Half width of each row from the crown down; the first non-zero row is the crown. */
  readonly widths: readonly number[];
  /** The lowest hair row all round, from the face to the back. */
  readonly line: readonly EdgeSpan[];
  /** The same for the left side, when the two differ. */
  readonly lineLeft?: readonly EdgeSpan[];
  /** How far locks flick out on a row: always, or for the share of locks above a chance. */
  readonly jut?: Readonly<Record<number, number | readonly [above: number, far: number]>>;
  /** Locks only flick out behind this direction, or only before it. */
  readonly jutBehind?: number;
  readonly jutBefore?: number;
  /** Flicks repeating down and round the head instead. */
  readonly ripple?: readonly number[];
  readonly shade: Shade;
  /** Clipped sides behind a direction: how much skin shows through on each row. */
  readonly fade?: { readonly from: number; readonly rows: Readonly<Record<number, number>> };
  /** Clipped under longer hair, behind a direction and below a row. */
  readonly undercut?: { readonly from: number; readonly row: number; readonly tip: number };
  /** Direction of a combed parting. */
  readonly parting?: number;
  /** A whorl at the crown of the back of the head. */
  readonly whorl?: boolean;
  /** A parting down the back. */
  readonly backParting?: boolean;
  /** Ears: partly under the hair, or standing clear of it. */
  readonly ears?: 'under' | 'clear';
  /** First row of the neck from behind; 10 when left out. */
  readonly neck?: number;
  /** Ears show from behind only once the head is turned, a row lower. */
  readonly earsLow?: boolean;
  readonly spikes?: readonly Spike[];
  readonly lumps?: readonly Lump[];
  /** From the side: the lowest fringe row for each column in front of the ear. */
  readonly sideFringe?: Readonly<Record<number, number>>;
  /** A scarf from the side: its last row under the chin, and how far forward it goes there. */
  readonly chin?: readonly [last: number, reach: number, hem: number];
  /** From the side: the swept fringe, the back of the head (row and first column), and the lock by the ear. */
  readonly side?: {
    readonly fringe: readonly SideRow[];
    /** More of it when facing left. */
    readonly fringeLeft?: readonly SideRow[];
    readonly nape: ReadonlyArray<readonly [y: number, from: number]>;
    /** From this row the back of the head is in the deepest colour. */
    readonly napeDark?: number;
    readonly lock?: { readonly to: number; readonly inner?: Tone };
  };
  /**
   * The lower head from behind at an angle, rows 8 to 14: a b m d hair, f clipped hair, A skin,
   * t its shade, n the nape, e the corner of the eye, h the cheek, * whatever the shell drew. Left
   * out, the hair covers the neck.
   */
  readonly behind?: readonly string[];
  /** The far side of long hair hangs behind the body. */
  readonly hangsBehind?: boolean;
  /** Part of the style itself. */
  readonly beard?: Beard;
  readonly parts?: readonly HairPart[];
}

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

/** A lock ends in a point: longest in its middle. */
export const tip = (across: number, length: number): number => length * (1 - Math.abs(2 * across - 1));

/** A repeatable number per lock; the seed gives people with the same style their own version. */
export const lockNoise = (p: LockPoint, channel: number): number => noise(p.lock, channel + p.seed * 13);

export function lockPoint(style: HairStyle, f: number, seed: number): LockPoint {
  const turn = ((f + Math.PI) / (2 * Math.PI)) * style.locks;
  return { f, off: Math.abs(f), lock: Math.trunc(turn) % style.locks, across: mod(turn, 1), seed };
}

/** The lowest hair row, with a seeded person's pointed fringe a little shorter or longer lock by lock. */
export function hairEdge(style: HairStyle, p: LockPoint): number {
  const line = p.f < 0 ? style.lineLeft ?? style.line : style.line;
  let at = 0;
  while (at < line.length - 1 && p.off >= line[at]!.to!) at++;
  const span = line[at]!;
  let row = span.row;
  if (span.tip !== undefined) {
    row += tip(p.across, span.tip + (span.ragged === undefined ? 0 : lockNoise(p, 5) * span.ragged));
    if (p.seed !== 0 && p.off >= 0.2 && p.off < 0.9) row += Math.floor(lockNoise(p, 21) * 3) * 0.5 - 0.5;
  }
  if (span.notch && p.across >= span.notch[0]) row -= span.notch[1];
  return span.slope ? row + span.slope[1] * Math.max(0, p.off - span.slope[0]) : row;
}

/** How far a lock flicks out past the round of the head on a row. */
export function hairJut(style: HairStyle, p: LockPoint, y: number): number {
  if (style.ripple) return style.ripple[mod(y + p.lock, style.ripple.length)]!;
  if (p.off <= (style.jutBehind ?? -1) || p.off > (style.jutBefore ?? 9)) return 0;
  const jut = style.jut?.[y] ?? 0;
  if (typeof jut === 'number') return jut;
  return lockNoise(p, 9) > jut[0] ? jut[1] : 0;
}

export const crownOf = (style: HairStyle): number => style.widths.findIndex((w) => w > 0);

/** Columns a row swings aside: nothing at the root, most at the tip. */
export function swayAt(loose: Loose | undefined, y: number, sway: number): number {
  if (!loose || sway === 0 || y <= loose.from || y > (loose.last ?? Infinity)) return 0;
  const along = Math.min(1, (y - loose.from) / (loose.to - loose.from)) ** 1.25;
  return Math.sign(sway) * Math.floor(Math.abs(sway) * loose.reach * along + 0.5);
}
