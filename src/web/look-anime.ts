import type { LookChoice } from '../core/cast';
import { HAIR_IDS, hairStyle, suits, type HairId } from './anime/hair/registry';
import { bottomsFor, suitsTop } from './anime/outfits/pairing';
import { TOP_IDS, topOf, type TopId } from './anime/outfits/tops';
import type { AnimeLook, AnimeSex } from './anime/types';

/**
 * What the Look panel offers for the anime people: the hairstyles and outfits that suit the person
 * as drawn now, each with the change to the saved choice. The nearest classic hair and outfit are
 * saved along, so the same choice still makes sense with the classic art.
 */

export interface LookOption {
  readonly id: string;
  readonly label: string;
  readonly on: boolean;
  readonly choice: LookChoice;
}

const covers = (id: HairId): boolean => hairStyle(id).scarf === true;
const without = (c: LookChoice, ...keys: readonly (keyof LookChoice)[]): LookChoice => Object.fromEntries(Object.entries(c).filter(([k]) => !keys.includes(k as keyof LookChoice)));

/** Hair colours and scarf colours are two lists: an index into one means nothing in the other. */
export function styleOptions(now: AnimeLook, choice: LookChoice): readonly LookOption[] {
  return HAIR_IDS.filter((id) => suits(id, now.sex)).map((id) => ({
    id,
    label: id.replaceAll('-', ' '),
    on: id === now.hair,
    choice: { ...(covers(id) === covers(now.hair) ? choice : without(choice, 'hairColour')), style: id, hair: hairStyle(id).standsFor[0]! },
  }));
}

const classicOf = (id: TopId): NonNullable<LookChoice['outfit']> => topOf(id).standsFor[0] ?? (id === 'classic-hoodie' ? 'hoodie' : 'blazer');

export function wearOptions(now: AnimeLook, choice: LookChoice): readonly LookOption[] {
  return TOP_IDS.filter((id) => suitsTop(id, now.sex, now.hair) && bottomsFor(id, now.sex, now.hair).length > 0).map((id) => ({
    id,
    label: topOf(id).name,
    on: id === now.wears,
    choice: { ...choice, wear: id, outfit: classicOf(id) },
  }));
}

/** Man or woman: what was picked for the other one goes. */
export function asBody(body: AnimeSex, now: AnimeLook, choice: LookChoice): LookChoice {
  if (body === now.sex) return { ...choice, body };
  const kept = without(choice, 'style', 'hair', 'wear', 'outfit', ...(covers(now.hair) ? (['hairColour'] as const) : []));
  return { ...kept, body };
}
