import { CURLY } from './curly';
import { LONG } from './long';
import { MESSY } from './messy';
import { PONYTAIL } from './ponytail';
import { SPIKY } from './spiky';
import type { HairStyle } from './style';
import { TUDUNG } from './tudung';

/**
 * Every hairstyle. To add one: write its file (see style.ts), then add its line here. The name
 * becomes an AnimeHair, the drawing needs no change, and preview sheets pick it up.
 */
export const HAIR_STYLES = {
  messy: MESSY,
  curly: CURLY,
  ponytail: PONYTAIL,
  tudung: TUDUNG,
  long: LONG,
  spiky: SPIKY,
} as const satisfies Readonly<Record<string, HairStyle>>;

export type HairId = keyof typeof HAIR_STYLES;
export const HAIR_IDS: readonly HairId[] = Object.keys(HAIR_STYLES) as HairId[];

export const hairStyle = (id: HairId): HairStyle => HAIR_STYLES[id];

/** Whether a style suits a man or a woman. */
export function suits(id: HairId, sex: 'm' | 'f'): boolean {
  const { sexes } = hairStyle(id);
  return sexes === 'both' || sexes === sex;
}
