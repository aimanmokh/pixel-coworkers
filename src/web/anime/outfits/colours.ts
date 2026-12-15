import type { Ramp3 } from '../types';

/** The colours clothes come in, and which go together. */

/** Cloth and metal that details always use. */
export const FIXED = {
  white: ['ffffff', 'f0ece4', 'c6bfb8'],
  cream: ['fff3d8', 'efdcb6', 'c4a97e'],
  ink: ['4a4860', '302e42', '201e2e'],
  grey: ['b4b8c4', '8d92a2', '686c7e'],
  denim: ['7fa3d0', '5079ad', '38578a'],
  canvas: ['d9b98a', 'b98f5c', '8a663e'],
  slate: ['66708a', '495068', '31364a'],
  leather: ['a9714a', '7c4c2f', '54311f'],
  gold: ['ffe79a', 'e8b94a', 'a97a2a'],
} as const satisfies Readonly<Record<string, Ramp3>>;

/** Light leans warm, dark leans cool. */
export const RAMPS = {
  ...FIXED,
  coral: ['f59483', 'dd6a5c', 'a84450'],
  red: ['e8655c', 'c23e46', '8a2a3f'],
  maroon: ['a34c62', '7a3049', '521f38'],
  rose: ['f7bcc4', 'e58f9f', 'b5647f'],
  mustard: ['f6cf6b', 'dfa539', 'ad7428'],
  orange: ['ffab68', 'ea7b3b', 'b24f2f'],
  olive: ['a8b06a', '7d8749', '565f37'],
  forest: ['5f9b78', '3b7259', '275043'],
  sage: ['bcd2ae', '93b08a', '698768'],
  teal: ['58bab0', '379089', '266768'],
  mint: ['b3e6d2', '83c9b4', '579a8e'],
  sky: ['a9d3f0', '75abd9', '4f7eb0'],
  blue: ['6f9ade', '4a72bd', '345190'],
  navy: ['5a6c9c', '3b4973', '272f52'],
  lilac: ['cdb4e6', 'a388c8', '755f9c'],
  plum: ['a56b9e', '774677', '512e56'],
  brown: ['b08062', '835a45', '5a3b34'],
  charcoal: ['676b7e', '474a5c', '2e303f'],
  stone: ['d6cbb8', 'b3a48f', '857665'],
  khaki: ['cdb58a', 'a78d64', '786246'],
  sand: ['f0dfbd', 'd8bf94', 'a98e69'],
} as const satisfies Readonly<Record<string, Ramp3>>;
export type RampId = keyof typeof RAMPS;

export const SHOE_COLOURS = {
  white: ['e9ecf2', 'c4cad8'],
  ink: ['44425a', '29273a'],
  tan: ['b57b4c', '7f5135'],
  brown: ['7c4c2f', '54311f'],
  red: ['d9604a', '9f4232'],
  navy: ['4a5f96', '2f3d68'],
  teal: ['3b9a92', '2b736d'],
  rose: ['e58f9f', 'b5647f'],
} as const satisfies Readonly<Record<string, readonly [light: string, dark: string]>>;
export type ShoeColour = keyof typeof SHOE_COLOURS;

/** What goes with a main colour: bottoms, accents, and shirts worn inside. */
export interface Scheme {
  readonly bottoms: readonly RampId[];
  readonly accents: readonly RampId[];
  readonly shirts: readonly RampId[];
}
export const SCHEMES = {
  coral: { bottoms: ['ink', 'navy', 'denim', 'stone'], accents: ['navy', 'gold', 'mint'], shirts: ['cream', 'white'] },
  red: { bottoms: ['ink', 'charcoal', 'denim', 'khaki'], accents: ['navy', 'gold', 'cream'], shirts: ['cream', 'white', 'grey'] },
  maroon: { bottoms: ['charcoal', 'stone', 'ink', 'khaki'], accents: ['gold', 'rose', 'sky'], shirts: ['cream', 'rose'] },
  rose: { bottoms: ['navy', 'charcoal', 'denim', 'plum'], accents: ['maroon', 'navy', 'white'], shirts: ['white', 'cream'] },
  mustard: { bottoms: ['navy', 'denim', 'ink', 'brown'], accents: ['navy', 'maroon', 'forest'], shirts: ['white', 'navy'] },
  orange: { bottoms: ['navy', 'ink', 'denim', 'khaki'], accents: ['navy', 'teal', 'cream'], shirts: ['white', 'cream', 'navy'] },
  olive: { bottoms: ['khaki', 'ink', 'brown', 'denim'], accents: ['mustard', 'cream', 'orange'], shirts: ['cream', 'white', 'mustard'] },
  forest: { bottoms: ['khaki', 'ink', 'stone', 'charcoal'], accents: ['gold', 'cream', 'coral'], shirts: ['cream', 'white', 'mustard'] },
  sage: { bottoms: ['brown', 'navy', 'stone', 'charcoal'], accents: ['forest', 'maroon', 'white'], shirts: ['white', 'cream'] },
  teal: { bottoms: ['ink', 'khaki', 'navy', 'charcoal'], accents: ['gold', 'cream', 'coral'], shirts: ['white', 'cream'] },
  mint: { bottoms: ['navy', 'charcoal', 'denim', 'forest'], accents: ['teal', 'navy', 'coral'], shirts: ['white', 'cream'] },
  sky: { bottoms: ['navy', 'ink', 'khaki', 'charcoal'], accents: ['navy', 'coral', 'white'], shirts: ['white', 'cream', 'navy'] },
  blue: { bottoms: ['charcoal', 'khaki', 'ink', 'stone'], accents: ['gold', 'cream', 'coral'], shirts: ['white', 'cream', 'grey'] },
  navy: { bottoms: ['khaki', 'stone', 'grey', 'denim'], accents: ['gold', 'coral', 'sky'], shirts: ['white', 'cream', 'sky', 'mustard'] },
  lilac: { bottoms: ['navy', 'charcoal', 'plum', 'denim'], accents: ['plum', 'gold', 'navy'], shirts: ['white', 'cream'] },
  plum: { bottoms: ['charcoal', 'stone', 'ink', 'grey'], accents: ['gold', 'lilac', 'rose'], shirts: ['cream', 'rose', 'lilac'] },
  brown: { bottoms: ['khaki', 'ink', 'denim', 'stone'], accents: ['cream', 'mustard', 'sky'], shirts: ['cream', 'white', 'mustard'] },
  charcoal: { bottoms: ['stone', 'khaki', 'denim', 'maroon'], accents: ['coral', 'mustard', 'sky'], shirts: ['white', 'coral', 'mustard', 'sky'] },
  stone: { bottoms: ['navy', 'brown', 'charcoal', 'forest'], accents: ['maroon', 'navy', 'forest'], shirts: ['white', 'navy', 'maroon'] },
  sand: { bottoms: ['brown', 'navy', 'forest', 'denim'], accents: ['maroon', 'teal', 'navy'], shirts: ['white', 'navy', 'teal'] },
  white: { bottoms: ['navy', 'khaki', 'denim', 'charcoal'], accents: ['coral', 'teal', 'blue'], shirts: ['sky', 'coral'] },
} as const satisfies Readonly<Partial<Record<RampId, Scheme>>>;
export type SchemeId = keyof typeof SCHEMES;
export const SCHEME_IDS: readonly SchemeId[] = Object.keys(SCHEMES) as SchemeId[];
export const schemeOf = (id: SchemeId): Scheme => SCHEMES[id];

/** The sampin worn over baju Melayu in each main colour; the rest take navy or maroon. */
export const SAMPIN: Readonly<Partial<Record<SchemeId, RampId>>> = { maroon: 'ink', plum: 'ink', navy: 'maroon', blue: 'navy', charcoal: 'maroon' };
