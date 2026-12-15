import type { HairStyle } from './style';
import { BOB } from './styles/bob';
import { BRAID } from './styles/braid';
import { CREW } from './styles/crew';
import { CURLY } from './styles/curly';
import { CURTAINS } from './styles/curtains';
import { LOCS } from './styles/locs';
import { LONG } from './styles/long';
import { LOW_TAILS } from './styles/low-tails';
import { MAN_BUN } from './styles/man-bun';
import { MESSY } from './styles/messy';
import { MESSY_BUN } from './styles/messy-bun';
import { NEAT } from './styles/neat';
import { PIXIE } from './styles/pixie';
import { PONYTAIL } from './styles/ponytail';
import { PUFF } from './styles/puff';
import { SHAVED } from './styles/shaved';
import { SHAWL } from './styles/shawl';
import { SIDE_FRINGE } from './styles/side-fringe';
import { SPIKY } from './styles/spiky';
import { SPORTY_TUDUNG } from './styles/sporty-tudung';
import { TUDUNG } from './styles/tudung';
import { WAVES } from './styles/waves';
import { WAVY } from './styles/wavy';

/**
 * Every hairstyle. To add one: write its file in styles/ (see style.ts), then add its line here.
 * The name becomes an AnimeHair, the drawing needs no change, and preview sheets pick it up.
 */
export const HAIR_STYLES = {
  messy: MESSY,
  curly: CURLY,
  spiky: SPIKY,
  neat: NEAT,
  curtains: CURTAINS,
  crew: CREW,
  'man-bun': MAN_BUN,
  wavy: WAVY,
  'side-fringe': SIDE_FRINGE,
  locs: LOCS,
  shaved: SHAVED,
  ponytail: PONYTAIL,
  tudung: TUDUNG,
  long: LONG,
  bob: BOB,
  'low-tails': LOW_TAILS,
  braid: BRAID,
  'messy-bun': MESSY_BUN,
  pixie: PIXIE,
  waves: WAVES,
  puff: PUFF,
  shawl: SHAWL,
  'sporty-tudung': SPORTY_TUDUNG,
} as const satisfies Readonly<Record<string, HairStyle>>;

export type HairId = keyof typeof HAIR_STYLES;
export const HAIR_IDS: readonly HairId[] = Object.keys(HAIR_STYLES) as HairId[];

export const hairStyle = (id: HairId): HairStyle => HAIR_STYLES[id];

/** Whether a style suits a man or a woman. */
export const suits = (id: HairId, sex: 'm' | 'f'): boolean => hairStyle(id).sexes === sex;
