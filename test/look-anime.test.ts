import { describe, expect, it } from 'vitest';
import { CAST_OPTIONS, validateCast, type LookChoice } from '../src/core/cast';
import { HAIR_IDS } from '../src/web/anime/hair/registry';
import { animeLookFor } from '../src/web/anime/looks';
import { TOP_IDS } from '../src/web/anime/outfits/tops';
import type { AnimeLook, AnimeSex } from '../src/web/anime/types';
import { sexOf } from '../src/web/anime-life/names';
import { asBody, extraFits, styleOptions, wearOptions } from '../src/web/look-anime';
import { BOSS_LOOK, BOTTOMS, lookFor, withChoice, type Look } from '../src/web/people/look';

const draw = (base: Look, choice: LookChoice, who: string): AnimeLook => {
  const look = withChoice(base, choice);
  return animeLookFor(look, sexOf({ id: who, name: null, look, choice }), who);
};
const LEAD = lookFor('someone', { kind: 'lead' });
const WHO: ReadonlyArray<readonly [string, Look]> = [['boss', BOSS_LOOK], ['someone', LEAD]];
const BODIES: readonly AnimeSex[] = ['m', 'f'];

describe('the saved names of hairstyles and outfits', () => {
  it('are exactly the ones the art has', () => {
    expect([...CAST_OPTIONS.style].sort()).toEqual([...HAIR_IDS].sort());
    expect([...CAST_OPTIONS.wear].sort()).toEqual([...TOP_IDS].sort());
  });
});

describe.each(WHO)('the Look panel for %s', (who, base) => {
  it.each(BODIES)('draws every hairstyle it offers (%s)', (body) => {
    const now = draw(base, { body }, who);
    const options = styleOptions(now, { body });
    expect(options).toHaveLength(body === 'm' ? 11 : 12);
    expect(options.filter((o) => o.on).map((o) => o.id)).toEqual([now.hair]);
    for (const o of options) {
      expect(validateCast({ version: 1, looks: {}, boss: o.choice })).not.toBeNull();
      expect(draw(base, o.choice, who).hair).toBe(o.id);
    }
  });

  it.each(BODIES)('draws every outfit it offers, over every hairstyle (%s)', (body) => {
    for (const style of styleOptions(draw(base, { body }, who), { body })) {
      const now = draw(base, style.choice, who);
      for (const o of wearOptions(now, style.choice)) {
        const drawn = draw(base, o.choice, who);
        expect(drawn.wears).toBe(o.id);
        expect(drawn.hair).toBe(style.id);
      }
    }
  });

  it('wears the trousers and shoes that were picked', () => {
    const drawn = draw(base, { body: 'm', wear: 'cardigan', outfit: 'shirt', bottom: 'khaki', shoe: 2 }, who);
    const other = draw(base, { body: 'm', wear: 'cardigan', outfit: 'shirt', bottom: 'navy', shoe: 0 }, who);
    if (drawn.outfit?.bottom !== 'jeans') expect(drawn.bottoms).not.toEqual(other.bottoms);
    expect(drawn.shoes).not.toEqual(other.shoes);
    expect(Object.keys(BOTTOMS)).toContain('khaki');
  });
});

describe('man or woman', () => {
  it('drops what only suited the other, and keeps the rest', () => {
    const choice: LookChoice = { body: 'f', style: 'shawl', hair: 'tudung', hairColour: 2, wear: 'baju-kurung', outfit: 'dress', skin: 1, shoe: 3 };
    const now = draw(BOSS_LOOK, choice, 'boss');
    expect(now).toMatchObject({ hair: 'shawl', wears: 'baju-kurung' });
    expect(asBody('m', now, choice)).toEqual({ body: 'm', skin: 1, shoe: 3 });
    expect(asBody('f', now, choice)).toEqual(choice);
  });

  it('a scarf colour is not taken for a hair colour', () => {
    const choice: LookChoice = { body: 'f', style: 'tudung', hair: 'tudung', hairColour: 6 };
    const bob = styleOptions(draw(BOSS_LOOK, choice, 'boss'), choice).find((o) => o.id === 'bob')!;
    expect(bob.choice.hairColour).toBeUndefined();
  });
});

describe('picking without saying man or woman first', () => {
  it.each(WHO)('%s stays who they were drawn as', (who, base) => {
    const now = draw(base, {}, who);
    for (const o of [...styleOptions(now, {}), ...wearOptions(now, {})]) expect(draw(base, o.choice, who).sex).toBe(now.sex);
  });

  it('offers only the extras that are drawn', () => {
    for (const [who, base] of WHO) {
      for (const body of BODIES) {
        for (const style of styleOptions(draw(base, { body }, who), { body })) {
          for (const extra of CAST_OPTIONS.extras) {
            const now = draw(base, style.choice, who);
            const worn = draw(base, { ...style.choice, extras: [extra] }, who);
            expect(worn.extras.includes(extra)).toBe(extraFits(extra, now));
          }
        }
      }
    }
  });
});
