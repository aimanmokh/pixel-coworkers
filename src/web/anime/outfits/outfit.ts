import type { Ramp3 } from '../types';
import type { AccessoryId } from './accessories';
import type { BottomId, ShoeId } from './bottoms';
import type { TopId } from './tops';

/** What one person has on: names from the registries, and the colours they come in. */
export interface AnimeOutfit {
  readonly top: TopId;
  readonly bottom: BottomId;
  readonly shoes: ShoeId;
  readonly accessories: readonly AccessoryId[];
  readonly hat: 'songkok' | null;
  readonly colours: OutfitColours;
}

export interface OutfitColours {
  /** The main colour: a person's own, or their team's. */
  readonly top: Ramp3;
  readonly bottom: Ramp3;
  readonly accent: Ramp3;
  /** A tee or shirt worn inside. */
  readonly shirt: Ramp3;
  /** The cloth round the waist of baju Melayu. */
  readonly sampin: Ramp3;
  readonly shoes: readonly [light: string, dark: string];
  /** The lanyard's strap, when it is not the accent. */
  readonly strap?: string;
}

/** The pieces alone: equal for two people in the same clothes, whatever the colours. */
export const outfitShape = (o: AnimeOutfit): string => [o.top, o.bottom, o.shoes, [...o.accessories].sort().join('+'), o.hat ?? ''].join('/');

/** Equal only for outfits drawn alike: the pieces, then their colours. */
export function outfitKey(o: AnimeOutfit): string {
  const { top, bottom, accent, shirt, sampin, shoes, strap } = o.colours;
  return [outfitShape(o), top[1], bottom[1], accent[1], shirt[1], sampin[1], shoes[0], strap ?? ''].join('|');
}
