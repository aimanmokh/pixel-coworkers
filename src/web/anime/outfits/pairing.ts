import { hairStyle, type HairId } from '../hair/registry';
import type { AnimeSex } from '../types';
import { ACCESSORY_IDS, accessoryOf, type AccessoryId } from './accessories';
import { bottomOf, shoeOf, type BottomId, type ShoeId } from './bottoms';
import type { AnimeOutfit } from './outfit';
import { topOf, type TopId } from './tops';

/** What goes with what. Data first (in the registries), then a few small rules. */

const SHOES_BY_FORMAL: readonly (readonly ShoeId[])[] = [['sneakers', 'boots'], ['sneakers', 'loafers', 'boots', 'flats'], ['loafers', 'flats']];
const NO_BOOTS: ReadonlySet<BottomId> = new Set<BottomId>(['shorts', 'wide', 'a-line', 'kain', 'dress-long']);

/** Short hair a songkok sits on, and hair that is fine with baju Melayu without one. */
const SONGKOK_HAIR: ReadonlySet<HairId> = new Set<HairId>(['crew', 'neat', 'shaved']);
const SHORT_HAIR: ReadonlySet<HairId> = new Set<HairId>(['messy', 'spiky', 'curly']);

const covered = (hair: HairId): boolean => hairStyle(hair).scarf === true;

/** Whether a top suits a person, before anything is said about the rest. */
export function suitsTop(top: TopId, sex: AnimeSex, hair: HairId): boolean {
  const t = topOf(top);
  if (!t.sexes.includes(sex) || (covered(hair) && !t.modest)) return false;
  return t.hat === undefined || SONGKOK_HAIR.has(hair) || SHORT_HAIR.has(hair);
}

export function bottomsFor(top: TopId, sex: AnimeSex, hair: HairId): readonly BottomId[] {
  return (topOf(top).bottoms as readonly BottomId[]).filter((id) => {
    const bottom = bottomOf(id);
    return bottom.sexes.includes(sex) && (!covered(hair) || bottom.modest === true);
  });
}

export function shoesFor(top: TopId, bottom: BottomId, sex: AnimeSex): readonly ShoeId[] {
  const t = topOf(top);
  const own = (t.shoes as readonly ShoeId[] | undefined) ?? SHOES_BY_FORMAL[t.formal]!;
  return own.filter((id) => {
    if (shoeOf(id).cut === 'flat') return sex === 'f';
    if (shoeOf(id).cut === 'boot') return !NO_BOOTS.has(bottom);
    return id !== 'loafers' || bottom !== 'shorts';
  });
}

export function accessoriesFor(top: TopId, sex: AnimeSex, hair: HairId): readonly AccessoryId[] {
  const t = topOf(top);
  return ACCESSORY_IDS.filter((id) => {
    if (t.without?.includes(id) || !accessoryOf(id).sexes.includes(sex)) return false;
    if (id === 'watch') return t.sleeve.length < 4;
    if (id === 'scarf' || id === 'lanyard') return !covered(hair);
    if (id === 'backpack') return t.formal < 2;
    return id !== 'tote' || sex === 'f' || t.formal < 2;
  });
}

export const hatFor = (top: TopId, hair: HairId): AnimeOutfit['hat'] => (SONGKOK_HAIR.has(hair) ? topOf(top).hat ?? null : null);

/** Pairs that may not be worn together; the first one stays. */
export const RIVALS: ReadonlyArray<readonly [kept: AccessoryId, dropped: AccessoryId]> = [['backpack', 'tote'], ['lanyard', 'scarf']];

/** Everything wrong with an outfit on a person, as text; empty for a good pairing. */
export function outfitProblems(o: AnimeOutfit, sex: AnimeSex, hair: HairId): readonly string[] {
  const allowed = accessoriesFor(o.top, sex, hair);
  return [
    ...(suitsTop(o.top, sex, hair) ? [] : [`${o.top} does not suit this person`]),
    ...(bottomsFor(o.top, sex, hair).includes(o.bottom) ? [] : [`${o.bottom} does not go with ${o.top}`]),
    ...(shoesFor(o.top, o.bottom, sex).includes(o.shoes) ? [] : [`${o.shoes} are the wrong shoes`]),
    ...o.accessories.filter((a) => !allowed.includes(a)).map((a) => `${a} clashes`),
    ...RIVALS.filter(([a, b]) => o.accessories.includes(a) && o.accessories.includes(b)).map(([a, b]) => `${a} with ${b}`),
    ...(o.hat === null || o.hat === hatFor(o.top, hair) ? [] : ['a songkok only goes with baju Melayu and short hair']),
  ];
}
