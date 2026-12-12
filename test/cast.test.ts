import { describe, expect, it } from 'vitest';
import { CAST_OPTIONS, castLookFor, validateCast, withProjectLook } from '../src/core/cast';
import { BOTTOMS, BUILD_WEIGHTS, HAIR_WEIGHTS, HAIRS, OUTERS, OUTFIT_WEIGHTS, SCARVES, SHOES, SKINS, TEAM_HUES } from '../src/web/people/look';

describe('cast file', () => {
  it('keeps a valid look per project', () => {
    const doc = { version: 1, looks: { 'shop-api': { build: 'slim', hair: 'tudung', hairColour: 6, skin: 4, outfit: 'dress', team: 'pink', extras: ['glasses'], bottom: 'navy', outer: 'plum', shoe: 2 } } };
    expect(validateCast(doc)).toEqual(doc);
  });

  it('accepts partial looks and an empty cast', () => {
    expect(validateCast({ version: 1, looks: { blog: { hair: 'curly' } } })).toEqual({ version: 1, looks: { blog: { hair: 'curly' } } });
    expect(validateCast({ version: 1, looks: {} })).toEqual({ version: 1, looks: {} });
  });

  it('rejects unknown values, wrong types, extra fields and odd project names', () => {
    const bad = [
      null, 'x', { version: 2, looks: {} }, { version: 1 },
      { version: 1, looks: { a: { hair: '<script>' } } },
      { version: 1, looks: { a: { skin: 9 } } },
      { version: 1, looks: { a: { skin: 1.5 } } },
      { version: 1, looks: { a: { hairColour: 7, hair: 'tudung' } } },
      { version: 1, looks: { a: { extras: ['lanyard'] } } },
      { version: 1, looks: { a: { extras: ['glasses', 'glasses'] } } },
      { version: 1, looks: { a: { evil: 1 } } },
      { version: 1, looks: { '': { hair: 'bob' } } },
      { version: 1, looks: { ['x'.repeat(61)]: { hair: 'bob' } } },
      { version: 1, looks: { __proto__x: {} }, extra: 1 },
    ];
    for (const doc of bad) expect(validateCast(doc)).toBeNull();
  });

  it('caps the number of projects', () => {
    const looks = Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`p${i}`, { hair: 'bob' }]));
    expect(validateCast({ version: 1, looks })).toBeNull();
  });

  it('offers exactly the options the character art has', () => {
    expect(CAST_OPTIONS.build).toEqual(BUILD_WEIGHTS.map(([b]) => b));
    expect(CAST_OPTIONS.outfit).toEqual(OUTFIT_WEIGHTS.map(([o]) => o));
    expect([...CAST_OPTIONS.hair].sort()).toEqual(HAIR_WEIGHTS.map(([h]) => h).sort());
    expect(CAST_OPTIONS.team).toEqual(Object.keys(TEAM_HUES));
    expect(CAST_OPTIONS.bottom).toEqual(Object.keys(BOTTOMS));
    expect(CAST_OPTIONS.outer).toEqual(Object.keys(OUTERS));
    expect(CAST_OPTIONS.skins).toBe(SKINS.length);
    expect(CAST_OPTIONS.hairColours).toBe(HAIRS.length);
    expect(CAST_OPTIONS.scarves).toBe(SCARVES.length);
    expect(CAST_OPTIONS.shoes).toBe(SHOES.length);
  });
});

describe('looking up and changing a project look', () => {
  const cast = { version: 1 as const, looks: { shop: { hair: 'bob' as const } } };
  it('finds own entries only', () => {
    expect(castLookFor(cast, 'shop')).toEqual({ hair: 'bob' });
    expect(castLookFor(cast, 'constructor')).toBeUndefined();
    expect(castLookFor(null, 'shop')).toBeUndefined();
  });
  it('sets and removes one project without touching the rest', () => {
    const added = withProjectLook(cast, 'blog', { hair: 'curly' });
    expect(added.looks).toEqual({ shop: { hair: 'bob' }, blog: { hair: 'curly' } });
    expect(withProjectLook(added, 'shop', null).looks).toEqual({ blog: { hair: 'curly' } });
    expect(cast.looks).toEqual({ shop: { hair: 'bob' } });
  });
});
