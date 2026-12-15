import { hash, type Outfit as ClassicOutfit } from '../../people/look';
import type { HairId } from '../hair/registry';
import type { AnimeSex, Ramp3 } from '../types';
import { accessoryOf, type AccessoryId } from './accessories';
import { bottomOf, shoeOf, type BottomId, type ShoeId } from './bottoms';
import { RAMPS, SAMPIN, SCHEME_IDS, schemeOf, SHOE_COLOURS, type RampId, type SchemeId, type ShoeColour } from './colours';
import type { AnimeOutfit, OutfitColours } from './outfit';
import { accessoriesFor, bottomsFor, hatFor, RIVALS, shoesFor, suitsTop } from './pairing';
import { TOP_IDS, topOf, type TopId } from './tops';

/**
 * Dressing a person: the same wishes always give the same clothes, every choice follows the
 * pairing rules, and the main colour is the one asked for, so a team reads on every outfit.
 */

export interface OutfitWish {
  /** Who, or which roll: another seed gives other clothes. */
  readonly seed: string;
  readonly sex: AnimeSex;
  readonly hair: HairId;
  /** The main colour, light to dark: a person's own, or their team's. */
  readonly main: Ramp3;
  /** The classic clothes to stay close to; anything goes when left out. */
  readonly like?: ClassicOutfit;
  /** The top picked by hand, worn whenever it suits the person. */
  readonly top?: TopId;
  /** A named colour for the bottoms, worn when it goes with the rest. */
  readonly bottoms?: RampId;
  /** The bottoms' colour was picked by hand: it is worn whatever the rest. */
  readonly bottomsPicked?: boolean;
  /** Accessories they must have for their role; only tops that take them are picked, if any suit. */
  readonly needs?: readonly AccessoryId[];
  /** The lanyard's strap. */
  readonly strap?: string;
  /** Something is worn on the head already, so no songkok. */
  readonly headwear?: boolean;
}

type Choose = <T>(salt: string, list: readonly T[]) => T;

const chooser = (seed: string): Choose => (salt, list) => list[hash(`${seed}:${salt}`) % list.length]!;
const chance = (seed: string, salt: string, percent: number): boolean => hash(`${seed}:${salt}`) % 100 < percent;

/** The named scheme whose main colour is nearest to a ramp. */
export function nearestScheme(main: Ramp3): SchemeId {
  const channels = (hex: string): readonly number[] => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const own = channels(main[1]);
  const away = (id: SchemeId): number => channels(RAMPS[id][1]).reduce((sum, v, i) => sum + (v - own[i]!) ** 2, 0);
  return SCHEME_IDS.reduce((best, id) => (away(id) < away(best) ? id : best));
}

/** Tops with white parts melt together with a pale main colour. */
const PALE: ReadonlySet<RampId> = new Set<RampId>(['white', 'cream', 'sand', 'stone', 'sky', 'mint', 'rose', 'lilac']);
const PART_WHITE: ReadonlySet<TopId> = new Set<TopId>(['raglan', 'striped-tee', 'knit-vest']);

/** Every top someone could wear for a wish: closest first to what they need, then to what they had. */
function topsFor(w: OutfitWish): readonly TopId[] {
  const wearable = TOP_IDS.filter((id) => suitsTop(id, w.sex, w.hair) && bottomsFor(id, w.sex, w.hair).length > 0 && !(w.headwear && topOf(id).hat));
  const narrowed = (from: readonly TopId[], keep: (id: TopId) => boolean): readonly TopId[] => {
    const kept = from.filter(keep);
    return kept.length > 0 ? kept : from;
  };
  const able = narrowed(wearable, (id) => (w.needs ?? []).every((a) => accessoriesFor(id, w.sex, w.hair).includes(a)));
  const close = narrowed(able, (id) => w.like === undefined || topOf(id).standsFor.includes(w.like));
  return PALE.has(nearestScheme(w.main)) ? narrowed(close, (id) => !PART_WHITE.has(id)) : close;
}

function weightedTop(w: OutfitWish): TopId {
  if (w.top !== undefined && suitsTop(w.top, w.sex, w.hair) && bottomsFor(w.top, w.sex, w.hair).length > 0) return w.top;
  const tops = topsFor(w);
  const weights = tops.map((id) => topOf(id).weight ?? 1);
  let left = ((hash(`${w.seed}:top`) % 10_000) / 10_000) * weights.reduce((a, b) => a + b, 0);
  const at = weights.findIndex((weight) => (left -= weight) < 0);
  return tops[at < 0 ? tops.length - 1 : at]!;
}

function bottomFor(w: OutfitWish, top: TopId, choose: Choose): BottomId {
  const all = bottomsFor(top, w.sex, w.hair);
  const skirts = w.like === 'skirt' ? all.filter((id) => bottomOf(id).kind === 'skirt') : [];
  return choose('bottom', skirts.length > 0 ? skirts : all);
}

/** What they need, and by chance what else fits. A lanyard is only worn for a role, since it says one. */
function accessoriesOf(w: OutfitWish, top: TopId): readonly AccessoryId[] {
  const needs = w.needs ?? [];
  const worn = accessoriesFor(top, w.sex, w.hair).filter((id) => needs.includes(id) || (id !== 'lanyard' && chance(w.seed, id, accessoryOf(id).share[w.sex])));
  const beaten = RIVALS.filter(([kept, dropped]) => worn.includes(kept) && worn.includes(dropped)).map(([, dropped]) => dropped);
  return worn.filter((id) => !beaten.includes(id));
}

const PALE_ACCENTS: ReadonlySet<RampId> = new Set<RampId>(['white', 'cream']);
const GOLD_OVER_WHITE: ReadonlySet<TopId> = new Set<TopId>(['batik', 'suit', 'shirt-tie']);

/** The colour of jeans, trousers or a skirt that go with a scheme. */
function bottomColour(w: OutfitWish, scheme: SchemeId, top: TopId, bottom: BottomId, choose: Choose): RampId {
  const own = topOf(top).bottomColour as RampId | undefined;
  if (own) return own;
  if (w.bottomsPicked && w.bottoms) return w.bottoms;
  if (bottom === 'jeans') return scheme === 'blue' || scheme === 'navy' ? 'charcoal' : 'denim';
  const open = schemeOf(scheme).bottoms.filter((id) => id !== scheme);
  const wished = w.bottoms !== undefined && open.includes(w.bottoms) ? w.bottoms : choose('bottom-colour', open);
  return wished === 'denim' && (bottom === 'chinos' || bottom === 'shorts') ? 'khaki' : wished;
}

function shoeColour(shoes: ShoeId, choose: Choose): OutfitColours['shoes'] {
  const colours: readonly ShoeColour[] =
    shoes === 'sneakers' ? ['white', 'ink', 'red', 'navy', 'teal'] : shoeOf(shoes).cut === 'flat' ? ['ink', 'tan', 'rose', 'navy'] : ['brown', 'tan', 'ink'];
  return SHOE_COLOURS[choose('shoe-colour', colours)];
}

function coloursFor(w: OutfitWish, top: TopId, bottom: BottomId, shoes: ShoeId, choose: Choose): OutfitColours {
  const scheme = nearestScheme(w.main);
  const { accents, shirts } = schemeOf(scheme);
  const cloth = bottomColour(w, scheme, top, bottom, choose);
  const bow = top === 'bow-blouse';
  const picked = choose('accent', accents.filter((id) => !bow || !PALE_ACCENTS.has(id)));
  const accent = picked === 'white' && GOLD_OVER_WHITE.has(top) ? 'gold' : picked;
  const trim: RampId = scheme === 'mustard' || scheme === 'orange' ? 'white' : 'gold';
  const kurung = top === 'baju-kurung';
  const matching = kurung && chance(w.seed, 'matching', 60);
  const kurungTrim = matching || cloth === 'denim' || cloth === 'ink' ? trim : cloth;
  return {
    top: w.main,
    bottom: matching ? w.main : RAMPS[kurung ? accent : cloth],
    accent: RAMPS[kurung ? kurungTrim : accent],
    shirt: RAMPS[choose('shirt', shirts)],
    sampin: RAMPS[SAMPIN[scheme] ?? choose('sampin', ['navy', 'maroon', 'ink'] as const)],
    shoes: shoeColour(shoes, choose),
    ...(w.strap ? { strap: w.strap } : {}),
  };
}

/** A whole outfit for a person; the same wish always gives the same one. */
export function pickOutfit(w: OutfitWish): AnimeOutfit {
  const choose = chooser(w.seed);
  const top = weightedTop(w);
  const bottom = bottomFor(w, top, choose);
  const shoes = choose('shoes', shoesFor(top, bottom, w.sex));
  return { top, bottom, shoes, accessories: accessoriesOf(w, top), hat: w.headwear ? null : hatFor(top, w.hair), colours: coloursFor(w, top, bottom, shoes, choose) };
}
