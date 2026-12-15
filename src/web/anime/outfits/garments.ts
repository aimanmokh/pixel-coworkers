import type { Outfit as ClassicOutfit } from '../../people/look';
import type { AnimeSex } from '../types';

/**
 * What clothes are made of: plain data, no drawing. The painter knows no garment by name, so a new
 * one is an entry in tops.ts, bottoms.ts or accessories.ts. Directions round the body are in
 * radians (0 at the front, positive to the right when facing us). Rows: torso 15 (shoulders) to 21
 * (hem), legs 22 to 25, shoes 26 and 27.
 */

/**
 * A colour by name: 'top' (the main one, which carries the team), 'bottom', 'shoes', 'accent',
 * 'shirt', 'sampin', 'strap', 'skin' or a fixed ramp (colours.ts), shaded with the body. 'name:1'
 * is one flat step of a ramp, 'light', 'mid' and 'dark' are the top's own, and six hex digits are
 * taken as they are.
 */
export type Ink = string;
type Rows = readonly [first: number, last: number];

export type Motif = 'flower' | 'sprig' | 'songket';
export type Layer =
  /** Cloth round a part of the body, half as wide as `half` each side of the front or back. */
  | { readonly kind: 'area'; readonly back?: boolean; readonly half: number; readonly rows: Rows; readonly ink: Ink }
  /** One pixel at each direction, on each row. What hangs swings below the chest. */
  | { readonly kind: 'mark'; readonly back?: boolean; readonly at: readonly number[]; readonly rows: readonly number[]; readonly ink: Ink; readonly hangs?: boolean }
  /** A repeating pattern; on the sleeves too when asked. */
  | { readonly kind: 'motif'; readonly motif: Motif; readonly rows: Rows; readonly inks: Readonly<Record<string, Ink>>; readonly sleeves?: boolean };

/** A collar, roll or hood, drawn after the head but never over hair. */
export interface Neck {
  readonly ramp: Ink;
  /** Shade in the middle and at the far edge: 0 light, 1 mid, 2 dark. */
  readonly shade?: number;
  readonly edge?: number;
  readonly front: readonly number[];
  readonly back: readonly number[];
  /** Half widths seen from the front and from the side. */
  readonly half: readonly [front: number, side: number];
  /** Open angle at the throat. */
  readonly gap?: number;
  /** How far it sits behind the neck. */
  readonly off?: number;
  readonly hood?: boolean;
}

export interface Sleeve {
  /** Arm rows covered: 3 to the elbow, 4 to the wrist. */
  readonly length: 3 | 4;
  readonly ramp?: Ink;
  readonly cuff?: Ink;
  /** Other colours for single arm rows. */
  readonly bands?: Readonly<Record<number, Ink>>;
}

export interface Top {
  readonly name: string;
  readonly sexes: readonly AnimeSex[];
  /** 0 casual, 1 smart casual, 2 formal. */
  readonly formal: 0 | 1 | 2;
  /** The classic people's outfits this can stand in for. */
  readonly standsFor: readonly ClassicOutfit[];
  /** How often it is picked against the others; 1 when left out. */
  readonly weight?: number;
  /** One of the six approved people's clothes, drawn by the original painter. */
  readonly original?: 'tie' | 'hoodie' | 'tee' | 'long' | 'polo';
  /** A whole outfit: its bottoms belong to it. */
  readonly full?: boolean;
  readonly sleeve: Sleeve;
  readonly layers: readonly Layer[];
  /** Cloth below the hem: its last row, how it widens, and its ramp (none: only where an area covers it). */
  readonly tail?: { readonly to: number; readonly flare: number; readonly ramp?: Ink };
  readonly neck?: Neck;
  /** Extra half width for each torso row. */
  readonly cut?: readonly number[];
  /** No shading at the waist. */
  readonly straight?: boolean;
  /** The main colour is mixed toward this one. */
  readonly tone?: readonly [colour: string, amount: number];
  readonly bottoms: readonly string[];
  /** The only shoes that go with it, when it is particular. */
  readonly shoes?: readonly string[];
  /** The only colour its bottoms come in. */
  readonly bottomColour?: string;
  /** Goes with a tudung as it is. */
  readonly modest?: boolean;
  /** Accessories that clash. */
  readonly without?: readonly string[];
  readonly hat?: 'songkok';
}

interface BottomBase {
  readonly name: string;
  readonly sexes: readonly AnimeSex[];
  readonly modest?: boolean;
  /** Its colour: the bottom's when left out, the top's for a suit or a dress. */
  readonly ramp?: Ink;
}
export interface Legs extends BottomBase {
  readonly kind: 'legs';
  readonly turnUp?: boolean;
  /** Wide legs fall over the shoe. */
  readonly wide?: boolean;
  /** Last row of cloth, for shorts. */
  readonly to?: number;
}
export interface Skirt extends BottomBase {
  readonly kind: 'skirt';
  readonly to: number;
  /** Half width at the waist, and how much it gains to the hem. */
  readonly half: number;
  readonly flare: number;
  readonly folds: 'soft' | 'plain' | 'pleat';
  readonly hem?: Ink;
}
export type Bottom = Legs | Skirt;

export interface Shoe {
  readonly name: string;
  /** A sole in its own colour. */
  readonly sole?: string;
  /** Boots come up the leg; flats show the foot. */
  readonly cut?: 'boot' | 'flat';
}

export interface Accessory {
  readonly name: string;
  readonly sexes: readonly AnimeSex[];
  /** Out of 100: how often it is worn where it fits, by men and women. */
  readonly share: Readonly<Record<AnimeSex, number>>;
  readonly layers?: readonly Layer[];
  readonly neck?: Neck;
  readonly carried?: 'backpack' | 'tote' | 'watch';
}
