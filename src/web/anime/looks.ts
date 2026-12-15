import { BOSS_LOOK, hash, HAIRS, type Look, type Pair } from '../people/look';
import { HAIR_IDS, hairStyle, suits, type HairId } from './hair/registry';
import type { AnimeExtra, AnimeLegs, AnimeLook, AnimeSex, AnimeSkin, Ramp3, Ramp4 } from './types';

/**
 * The anime version of a person's look: the same skin, hair, team colours and role cues, in the
 * new style. The same look and sex always give the same person.
 */

type Pick = (salt: string, n: number) => number;

const channels = (hex: string): readonly number[] => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** `a` moved toward `b` by `k`. */
function mix(a: string, b: string, k: number): string {
  const to = channels(b);
  return channels(a).map((v, i) => Math.round(v + (to[i]! - v) * k).toString(16).padStart(2, '0')).join('');
}
const lighter = (c: string, k: number): string => mix(c, 'ffffff', k);
/** Shadows lean violet, like the rest of the office. */
const darker = (c: string, k: number): string => mix(c, '1a1430', k);
const plain = (c: string): string => mix(c, c, 0);

/** The mid step is the look's own light colour, so a person still matches their chip and tag. */
const cloth = ([light, dark]: Pair): Ramp3 => [lighter(light, 0.28), plain(light), plain(dark)];
const ramp4 = ([light, dark]: Pair): Ramp4 => [lighter(light, 0.4), plain(light), plain(dark), darker(dark, 0.3)];

const SKIN_LIGHT: ReadonlyArray<readonly [AnimeSkin, string]> = [['fair', 'ffdcc0'], ['tan', 'e9b183'], ['brown', 'a86f4a'], ['deep', '7a4c34']];
const IRISES: Readonly<Record<AnimeSkin, readonly string[]>> = {
  fair: ['4a78c2', '3e8f6a', '6b4a2e', '7a5a9a', '8a6a34'],
  tan: ['6b4a2e', '5a3d2a', '3e8f6a', '8a5a24'],
  brown: ['7a4b28', '5a3520', '8a6224'],
  deep: ['6a4026', '8a5626', '4f3020'],
};

function skinOf(skin: Pair): AnimeSkin {
  const own = channels(skin[0]);
  const away = (hex: string): number => channels(hex).reduce((sum, v, i) => sum + (v - own[i]!) ** 2, 0);
  return SKIN_LIGHT.reduce((best, next) => (away(next[1]) < away(best[1]) ? next : best))[0];
}

/** Hair for each classic colour; the bold versions go to a few of the people who have it. */
interface HairTone {
  readonly natural: Ramp4;
  readonly bold?: readonly Ramp4[];
  /** Out of 100. */
  readonly boldShare?: number;
}
const NAVY: Ramp4 = ['6c7fb8', '3a4470', '272e54', '181c38'];
const VIOLET: Ramp4 = ['9a78c4', '5a4182', '3c2a5c', '261a3d'];
const FLAME: Ramp4 = ['ffa066', 'e8662f', 'b34223', '7d2a19'];
/** Nobody else is this white, so the boss is found at a glance. */
const BOSS_WHITE: Ramp4 = ['f6f4ef', 'd3cdc5', 'a39c96', '78726f'];
const HAIR_TONES: readonly HairTone[] = [
  { natural: ['655c74', '3a3244', '261f2e', '16111c'], bold: [NAVY, VIOLET], boldShare: 25 },
  { natural: ['84594a', '54362c', '38231d', '211411'] },
  { natural: ['b07a4e', '74462c', '50301f', '331c13'] },
  { natural: ['d98455', 'a8522f', '7a3620', '4f2114'], bold: [FLAME], boldShare: 35 },
  { natural: ['fff0ae', 'f6cb5f', 'd5973b', 'a06a2b'] },
  { natural: ['d8d2d2', 'a79fa3', '7b737b', '565059'] },
  { natural: ['9af0dc', '3fb8a5', '24806f', '175248'] },
  { natural: ['ffc9dc', 'f28bb0', 'c45a86', '8a3a60'] },
];

function hairColours(look: Look, hair: HairId, pick: Pick): Ramp4 {
  if (look.key === BOSS_LOOK.key) return BOSS_WHITE;
  const scarf = look.hair === 'tudung';
  if (hairStyle(hair).scarf) return ramp4(look.hairColour);
  const own = HAIRS.findIndex((h) => h[0] === look.hairColour[0]);
  if (!scarf && own < 0) return ramp4(look.hairColour);
  const tone = HAIR_TONES[scarf ? pick('hair-colour', 5) : own]!;
  return tone.bold && pick('bold', 100) < (tone.boldShare ?? 0) ? tone.bold[pick('bold-which', tone.bold.length)]! : tone.natural;
}

/** A style that suits the person and stands in for their classic hair, or any that suits when none does. */
function hairOf(look: Look, sex: AnimeSex, pick: Pick): HairId {
  const suitable = HAIR_IDS.filter((id) => suits(id, sex));
  const close = suitable.filter((id) => hairStyle(id).standsFor.includes(look.hair));
  const from = close.length > 0 ? close : suitable.filter((id) => !hairStyle(id).scarf);
  return from[pick('hair', from.length)]!;
}

interface Clothes {
  readonly top: Ramp3;
  readonly longSleeves: boolean;
  readonly bottoms: Ramp3;
  readonly legs: AnimeLegs;
  readonly marks: readonly AnimeExtra[];
}

function legsOf(look: Look, sex: AnimeSex, scarf: boolean, pick: Pick): AnimeLegs {
  if (sex === 'm') return 'trousers';
  const skirted = look.outfit === 'skirt' || look.outfit === 'dress';
  if (scarf) return skirted || pick('legs', 100) < 50 ? 'long-skirt' : 'trousers';
  if (!skirted) return 'trousers';
  return pick('legs', 100) < 70 ? 'skirt' : 'long-skirt';
}

function clothesOf(look: Look, sex: AnimeSex, scarf: boolean, pick: Pick): Clothes {
  const jacket = look.outfit === 'blazer';
  const top = jacket ? look.outer : look.top;
  const legs = legsOf(look, sex, scarf, pick);
  const dress = look.outfit === 'dress' && legs !== 'trousers';
  const warm = jacket || look.outfit === 'hoodie' || (look.outfit !== 'tee' && pick('sleeves', 100) < 55);
  const collared = (jacket || look.outfit === 'shirt') && !look.extras.includes('tie') && !scarf;
  return {
    top: cloth(top),
    longSleeves: scarf || warm,
    bottoms: dress ? [plain(top[0]), mix(top[0], top[1], 0.45), plain(top[1])] : cloth(look.bottom),
    legs,
    marks: [...(look.outfit === 'hoodie' ? (['hood'] as const) : []), ...(collared ? (['collar'] as const) : [])],
  };
}

const CARRIED: readonly AnimeExtra[] = ['glasses', 'beard', 'headphones', 'cap', 'lanyard', 'tie'];

function extrasOf(look: Look, sex: AnimeSex, hair: HairId, pick: Pick): readonly AnimeExtra[] {
  const scarf = hairStyle(hair).scarf === true;
  const kept = CARRIED.filter((e) => (look.extras as readonly string[]).includes(e) && !(e === 'beard' && sex === 'f') && !(e === 'cap' && scarf));
  const bow = sex === 'f' && !scarf && !kept.includes('cap') && pick('bow', 100) < 50;
  return bow ? [...kept, 'bow'] : kept;
}

/** How many versions of each hairstyle there are, the drawn original included. */
const SEEDS = 7;

export function animeLookFor(look: Look, sex: AnimeSex): AnimeLook {
  const pick: Pick = (salt, n) => hash(`${look.key}:${sex}:${salt}`) % n;
  const boss = look.key === BOSS_LOOK.key;
  const hair: HairId = boss && sex === 'm' ? 'messy' : hairOf(look, sex, pick);
  const skin = skinOf(look.skin);
  const { marks, ...clothes } = clothesOf(look, sex, hairStyle(hair).scarf === true, pick);
  const tool = look.extras.includes('pencil') ? 'pencil' : look.extras.includes('pen') ? 'pen' : null;
  return {
    key: `${sex}|${look.key}`,
    sex,
    skin,
    iris: IRISES[skin][pick('iris', IRISES[skin].length)]!,
    hair,
    hairColours: hairColours(look, hair, pick),
    ...clothes,
    shoes: [lighter(look.shoe, 0.12), darker(look.shoe, 0.25)],
    extras: [...extrasOf(look, sex, hair, pick), ...marks],
    accent: plain(look.accent),
    strap: plain(look.strap),
    seed: boss ? 0 : pick('seed', SEEDS),
    ...(tool ? { tool } : {}),
  };
}

export { ANIME_PRESETS } from './presets';
