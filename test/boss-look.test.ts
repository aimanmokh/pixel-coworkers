import { afterEach, describe, expect, it } from 'vitest';
import { validateCast, withBossLook, withProjectLook, type LookChoice } from '../src/core/cast';
import { animeLookFor } from '../src/web/anime-life/engine';
import { AnimeLife } from '../src/web/anime-life/office-life';
import { sexOf } from '../src/web/anime-life/names';
import { bossDress, setBossChoice } from '../src/web/people/boss-look';
import { BOSS_LOOK } from '../src/web/people/look';
import type { AnimeLook } from '../src/web/anime/types';

afterEach(() => setBossChoice(null));

const life = new AnimeLife(animeLookFor, undefined, () => false);
const drawn = (choice: LookChoice | null): AnimeLook => {
  setBossChoice(choice);
  return life.lookOf({ sid: 'boss', ...bossDress() });
};
const WHITE = animeLookFor(BOSS_LOOK, 'm').hairColours;

describe("the boss's own look", () => {
  it('is the standard boss until something is picked', () => {
    expect(bossDress().look).toBe(BOSS_LOOK);
    expect(drawn(null)).toMatchObject({ sex: 'm', hair: 'messy', hairColours: WHITE });
  });

  it('changes only what was picked', () => {
    const was = drawn(null);
    const now = drawn({ shoe: 1 });
    expect(now.hair).toBe(was.hair);
    expect(now.hairColours).toEqual(WHITE);
    expect(now.shoes).not.toEqual(was.shoes);
  });

  it('takes another hairstyle, colour, skin and glasses, and goes back on a reset', () => {
    const was = drawn(null);
    const now = drawn({ hair: 'curly', hairColour: 0, skin: 5, extras: ['glasses'] });
    expect(now.hair).not.toBe('messy');
    expect(now.hairColours).not.toEqual(WHITE);
    expect(now.skin).not.toBe(was.skin);
    expect(now.extras).toContain('glasses');
    expect(drawn(null)).toEqual(was);
  });

  it('can be a woman, with or without a tudung', () => {
    expect(drawn({ body: 'f' })).toMatchObject({ sex: 'f', hairColours: WHITE });
    expect(drawn({ body: 'f', hair: 'tudung', hairColour: 1 }).hair).toMatch(/tudung|shawl/);
    expect(sexOf({ id: 'x', name: 'Aisyah', look: BOSS_LOOK, choice: { body: 'm' } })).toBe('m');
  });

  it('is saved beside the project looks, and each leaves the other alone', () => {
    const a = withBossLook(withProjectLook(null, 'shop', { hair: 'bob' }), { body: 'f', hair: 'long' });
    expect(validateCast(a)).toEqual(a);
    expect(withProjectLook(a, 'blog', { hair: 'bun' }).boss).toEqual({ body: 'f', hair: 'long' });
    expect(withBossLook(a, null)).toEqual({ version: 1, looks: { shop: { hair: 'bob' } } });
    expect(validateCast({ version: 1, looks: {}, boss: { hair: 'wig' } })).toBeNull();
    expect(validateCast({ version: 1, looks: {}, boss: { body: 'x' } })).toBeNull();
  });
});

describe('Reset in the Look panel', () => {
  it('brings back the hair a coworker had', () => {
    const office = new AnimeLife(animeLookFor, undefined, () => false);
    const c = { sid: 'someone', look: BOSS_LOOK, firstName: () => 'Adam' };
    const was = office.lookOf(c);
    office.lookOf({ ...c, choice: { hair: 'curly', hairColour: 4 }, look: { ...BOSS_LOOK, hair: 'curly', key: 'picked' } });
    expect(office.lookOf(c).hair).toBe(was.hair);
    expect(office.lookOf(c).hairColours).toEqual(was.hairColours);
  });
});
