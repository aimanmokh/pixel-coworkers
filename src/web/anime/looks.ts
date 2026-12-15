import { BOSS_LOOK, BOTTOMS, hash, HAIRS, SCARVES, type Look, type Pair } from '../people/look';
import { HAIR_IDS, hairStyle, suits, type HairId } from './hair/registry';
import { bottomOf } from './outfits/bottoms';
import type { RampId } from './outfits/colours';
import type { Top } from './outfits/garments';
import { outfitKey, type AnimeOutfit } from './outfits/outfit';
import { pickOutfit } from './outfits/pick';
import { topOf } from './outfits/tops';
import type { AnimeExtra, AnimeLook, AnimeSex, AnimeSkin, Ramp3, Ramp4 } from './types';

/**
 * The anime version of a person's look: the same skin, hair, team colours and role cues, in the
 * new style. The same look and sex always give the same person.
 */

/** A repeatable choice below `n`, one per salt. */
type Choose = (salt: string, n: number) => number;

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

/** Hair for each classic colour, from the approved ramps; the bold ones go to a few of the people who have it. */
interface HairTone {
  readonly natural: readonly Ramp4[];
  readonly bold?: readonly Ramp4[];
  /** Out of 100. */
  readonly boldShare?: number;
}
const INK: Ramp4 = ['66719a', '343a56', '23273e', '14162a'];
const ESPRESSO: Ramp4 = ['8d6650', '4f3429', '38231d', '221412'];
const CHESTNUT: Ramp4 = ['c07a4c', '834829', '5c2f1c', '3a1c12'];
const WALNUT: Ramp4 = ['b89066', '84603f', '5f432c', '3d2a1c'];
const HONEY: Ramp4 = ['f2cd82', 'cb9545', '99692c', '6b451c'];
const WHEAT: Ramp4 = ['fff0ae', 'eecb66', 'c5963e', '8f662a'];
const AUBURN: Ramp4 = ['e58a5a', 'b04a28', '7d301c', '501c12'];
const SILVER: Ramp4 = ['f2f4fa', 'bfc6d6', '8d96ae', '626a84'];
const NAVY: Ramp4 = ['6c7fb8', '3a4470', '272e54', '181c38'];
const VIOLET: Ramp4 = ['a98ad8', '66499a', '45306e', '2b1d48'];
const ORANGE: Ramp4 = ['ffa066', 'e8662f', 'b34223', '7d2a19'];
const CRIMSON: Ramp4 = ['f5837c', 'c23a44', '8a2535', '571626'];
const TEAL: Ramp4 = ['8fe3d6', '36a59c', '23746f', '154c4c'];
const ROSE: Ramp4 = ['ffc0cf', 'ee7f9c', 'bb5277', '83355a'];
/** Warm white: nobody else has it, so the boss is found at a glance. */
const BOSS_WHITE: Ramp4 = ['ffffff', 'e6e0d8', 'b3aba3', '857d77'];

/** In the order of HAIRS. */
const HAIR_TONES: readonly HairTone[] = [
  { natural: [INK], bold: [NAVY, VIOLET], boldShare: 25 },
  { natural: [ESPRESSO] },
  { natural: [CHESTNUT, WALNUT] },
  { natural: [AUBURN], bold: [ORANGE, CRIMSON], boldShare: 35 },
  { natural: [WHEAT, HONEY] },
  { natural: [SILVER] },
  { natural: [TEAL] },
  { natural: [ROSE] },
];

/** The approved scarf nearest each classic one, in the order of SCARVES; null keeps the classic colour. */
const SCARF_TONES: ReadonlyArray<Ramp4 | null> = [
  ['fbd3cf', 'eeaaa8', 'c57c80', '9a5a62'],
  ['a7e0d0', '7cc7b6', '559b8d', '417a70'],
  null,
  ['f4e3c4', 'dcc196', 'b0926a', '86694a'],
  ['c6e2f8', '8fbfe6', '6192bf', '436c95'],
  null,
  ['7e8294', '52566a', '383b4c', '252734'],
];
const TRIMS = ['f4e3c4', 'fbd3cf', 'c6e2f8', 'a7e0d0', 'c191c0'] as const;

const toneAt = <T>(list: readonly T[], pairs: readonly Pair[], pair: Pair): T | undefined => list[pairs.findIndex((p) => p[0] === pair[0])];

function hairColours(look: Look, hair: HairId, pick: Choose, boss: boolean): Ramp4 {
  if (boss && look.hair !== 'tudung' && look.hairColour[0] === BOSS_LOOK.hairColour[0]) return BOSS_WHITE;
  if (hairStyle(hair).scarf) return toneAt(SCARF_TONES, SCARVES, look.hairColour) ?? ramp4(look.hairColour);
  // A classic scarf says nothing about the hair under it.
  const tone = look.hair === 'tudung' ? HAIR_TONES[pick('hair-colour', 5)] : toneAt(HAIR_TONES, HAIRS, look.hairColour);
  if (!tone) return ramp4(look.hairColour);
  const ramps = tone.bold && pick('bold', 100) < (tone.boldShare ?? 0) ? tone.bold : tone.natural;
  return ramps[pick('tone', ramps.length)]!;
}

/** A hairstyle picked by hand may leave no room for a cap or headset. */
const fitsHead = (e: AnimeExtra, hair: HairId): boolean => (e !== 'cap' || hairStyle(hair).cap === true) && (e !== 'headphones' || hairStyle(hair).headset !== false);

/** Whether a cap or headset this person's role or look gives them fits the style. */
function fits(look: Look, id: HairId): boolean {
  const style = hairStyle(id);
  return (!look.extras.includes('cap') || style.cap === true) && (!look.extras.includes('headphones') || style.headset !== false);
}

/** A style that suits the person, fits what they wear, and stands in for their classic hair if any does. */
function hairOf(look: Look, sex: AnimeSex, pick: Choose): HairId {
  const picked = look.picked?.style;
  if (picked && suits(picked, sex)) return picked;
  const scarf = sex === 'f' && look.hair === 'tudung';
  const suitable = HAIR_IDS.filter((id) => suits(id, sex) && (hairStyle(id).scarf === true) === scarf && (scarf || fits(look, id)));
  const close = suitable.filter((id) => hairStyle(id).standsFor.includes(look.hair));
  const from = close.length > 0 ? close : suitable;
  return from[pick('hair', from.length)]!;
}

/** Their own clothes as plain fields: what the boss and the approved six are drawn from. */
type Plain = Pick<AnimeLook, 'top' | 'longSleeves' | 'bottoms' | 'legs' | 'shoes'>;

const shoesOf = (look: Look): Plain['shoes'] => [lighter(look.shoe, 0.12), darker(look.shoe, 0.25)];

const bossClothes = (look: Look): Plain => ({
  top: cloth(look.outer),
  longSleeves: true,
  bottoms: cloth(look.bottom),
  legs: 'trousers',
  shoes: shoesOf(look),
});

/** The anime colour for each of the classic trousers. */
const BOTTOM_NAMES: Readonly<Record<string, RampId>> = { denim: 'denim', navy: 'navy', charcoal: 'charcoal', khaki: 'khaki', brown: 'brown', black: 'ink' };
const bottomName = (look: Look): RampId | undefined => BOTTOM_NAMES[Object.keys(BOTTOMS).find((name) => BOTTOMS[name]![0] === look.bottom[0]) ?? ''];

/** Men keep the cut of a shirt where the classic people had a skirt or dress. */
const likeOf = (look: Look, sex: AnimeSex): Look['outfit'] => (sex === 'm' && (look.outfit === 'skirt' || look.outfit === 'dress') ? 'shirt' : look.outfit);

/** The outfit a look turns into: its main colour is the look's own, and a role's lanyard stays on. */
function outfitOf(look: Look, sex: AnimeSex, hair: HairId, extras: readonly AnimeExtra[], who: string): AnimeOutfit {
  const { picked } = look;
  const outfit = pickOutfit({
    seed: `${who}:${sex}`,
    sex,
    hair,
    main: cloth(look.outfit === 'blazer' ? look.outer : look.top),
    like: likeOf(look, sex),
    ...(picked?.wear ? { top: picked.wear } : {}),
    bottoms: bottomName(look),
    bottomsPicked: picked?.bottom !== undefined,
    needs: extras.includes('lanyard') ? ['lanyard'] : [],
    strap: plain(look.strap),
    headwear: extras.includes('cap') || extras.includes('headphones'),
  });
  return picked?.shoe === undefined ? outfit : { ...outfit, colours: { ...outfit.colours, shoes: shoesOf(look) } };
}

const ORIGINAL_EXTRAS: Readonly<Record<NonNullable<Top['original']>, readonly AnimeExtra[]>> = { tie: ['tie'], hoodie: ['lanyard', 'hood'], polo: ['collar'], tee: [], long: [] };

/** Dress a person. The approved six's clothes become plain fields, which their own painter draws. */
export function wearOutfit(look: AnimeLook, outfit: AnimeOutfit): AnimeLook {
  const top = topOf(outfit.top);
  const bottom = bottomOf(outfit.bottom);
  const { colours } = outfit;
  const plainClothes: Plain = {
    top: colours.top,
    longSleeves: top.sleeve.length > 3,
    bottoms: colours.bottom,
    legs: bottom.kind === 'legs' ? 'trousers' : bottom.to > 25 ? 'long-skirt' : 'skirt',
    shoes: colours.shoes,
  };
  const { outfit: _before, ...person } = look;
  if (!top.original) return { ...person, ...plainClothes, outfit, wears: outfit.top, key: `${look.key}|${outfitKey(outfit)}` };
  return { ...person, ...plainClothes, extras: [...look.extras, ...ORIGINAL_EXTRAS[top.original]], wears: outfit.top, key: `${look.key}|${outfitKey(outfit)}` };
}

const CARRIED: readonly AnimeExtra[] = ['glasses', 'beard', 'headphones', 'cap', 'lanyard', 'tie'];

function extrasOf(look: Look, sex: AnimeSex, hair: HairId, pick: Choose): readonly AnimeExtra[] {
  const scarf = hairStyle(hair).scarf === true;
  const kept = CARRIED.filter((e) => (look.extras as readonly string[]).includes(e) && !(e === 'beard' && sex === 'f') && !((e === 'cap' || e === 'headphones' || e === 'lanyard') && scarf) && fitsHead(e, hair));
  const bow = sex === 'f' && !scarf && !kept.includes('cap') && pick('bow', 100) < 50;
  return bow ? [...kept, 'bow'] : kept;
}

const BEARDS = ['short', 'full', 'stubble', 'moustache', 'goatee'] as const;
const CLIPS: readonly Ramp3[] = [['ff92a6', 'e8607c', 'c03e5e'], ['ffe79a', 'ffd45e', 'e0a93a'], ['b8f0e4', '5fc8b8', '3a9488']];

/** The cut of what they wear: glasses, beard, a clip in the fringe, a scarf's second colour. */
function detailsOf(sex: AnimeSex, hair: HairId, extras: readonly AnimeExtra[], pick: Choose): Pick<AnimeLook, 'glasses' | 'beard' | 'clip' | 'trim'> {
  const scarf = hairStyle(hair).scarf === true;
  const clipped = sex === 'f' && !scarf && !extras.includes('cap') && pick('clip', 100) < 30;
  return {
    ...(extras.includes('glasses') ? { glasses: pick('glasses-shape', 2) ? 'square' : 'round' } : {}),
    ...(extras.includes('beard') ? { beard: BEARDS[pick('beard-cut', BEARDS.length)]! } : {}),
    ...(clipped ? { clip: CLIPS[pick('clip-colour', CLIPS.length)]! } : {}),
    ...(scarf && pick('trim', 100) < 45 ? { trim: TRIMS[pick('trim-colour', TRIMS.length)]! } : {}),
  };
}

/** How many versions of each hairstyle there are, the drawn original included. */
const SEEDS = 7;

/** The boss keeps their own hair and white whatever else they wear. */
const BOSS_WHO = 'boss';

/** `who` settles what the look leaves open (which cut of their hair, the tone, a clip), so it stays when their clothes change. */
export function animeLookFor(look: Look, sex: AnimeSex, who: string = look.key): AnimeLook {
  const pick: Choose = (salt, n) => hash(`${who}:${sex}:${salt}`) % n;
  const boss = who === BOSS_WHO || look.key === BOSS_LOOK.key;
  const hair: HairId = boss && !look.picked?.style && sex === 'm' && look.hair === BOSS_LOOK.hair && look.extras.every((e) => e !== 'cap') ? 'messy' : hairOf(look, sex, pick);
  const skin = skinOf(look.skin);
  const extras = extrasOf(look, sex, hair, pick);
  const tool = look.extras.includes('pencil') ? 'pencil' : look.extras.includes('pen') ? 'pen' : null;
  const person: AnimeLook = {
    key: who === look.key ? `${sex}|${who}` : `${sex}|${look.key}|${who}`,
    sex,
    skin,
    iris: IRISES[skin][pick('iris', IRISES[skin].length)]!,
    hair,
    hairColours: hairColours(look, hair, pick, boss),
    ...bossClothes(look),
    extras,
    ...detailsOf(sex, hair, extras, pick),
    accent: plain(look.accent),
    strap: plain(look.strap),
    seed: boss ? 0 : pick('seed', SEEDS),
    ...(tool ? { tool } : {}),
  };
  // The boss has clothes of their own until another outfit is picked; their tie goes with those.
  if (boss && !look.picked?.wear) return { ...person, wears: 'classic-blazer' };
  const bare = boss ? { ...person, extras: extras.filter((e) => e !== 'tie') } : person;
  return wearOutfit(bare, outfitOf(look, sex, hair, bare.extras, who));
}

export { ANIME_PRESETS } from './presets';
