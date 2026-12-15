import { describe, expect, it } from 'vitest';
import { HAIR_IDS, hairStyle, suits, type HairId } from '../src/web/anime/hair/registry';
import { animeLookFor, wearOutfit } from '../src/web/anime/looks';
import { NO_MOTION } from '../src/web/anime/motion/person-motion';
import { ACCESSORIES, ACCESSORY_IDS } from '../src/web/anime/outfits/accessories';
import { bottomOf } from '../src/web/anime/outfits/bottoms';
import { RAMPS, SCHEME_IDS } from '../src/web/anime/outfits/colours';
import { outfitKey, outfitShape, type AnimeOutfit } from '../src/web/anime/outfits/outfit';
import { bottomsFor, outfitProblems, shoesFor, suitsTop } from '../src/web/anime/outfits/pairing';
import { nearestScheme, pickOutfit, type OutfitWish } from '../src/web/anime/outfits/pick';
import { TOP_IDS, TOPS, topOf, type TopId } from '../src/web/anime/outfits/tops';
import { renderAnime } from '../src/web/anime/person';
import { rgb } from '../src/web/anime/pixels';
import { ANIME_PRESETS } from '../src/web/anime/presets';
import { quantise } from '../src/web/anime/quantise';
import { ANIME_STILL, ANIME_W, type AnimeLook, type AnimePose, type AnimeSex, type AnimeState } from '../src/web/anime/types';
import { lookFor } from '../src/web/people/look';
import { pieces } from './anime-pieces';

const SEXES = ['m', 'f'] as const;
const hairsOf = (sex: AnimeSex): readonly HairId[] => HAIR_IDS.filter((id) => suits(id, sex));
const LIKES = [undefined, 'tee', 'shirt', 'hoodie', 'blazer', 'dress', 'skirt'] as const;
const wish = (n: number, over: Partial<OutfitWish> = {}): OutfitWish => {
  const sex = SEXES[n % 2]!;
  const hairs = hairsOf(sex);
  return { seed: `person-${n}`, sex, hair: hairs[n % hairs.length]!, main: RAMPS[SCHEME_IDS[n % SCHEME_IDS.length]!], like: LIKES[n % LIKES.length], ...over };
};
const state = (over: Partial<AnimeState>): AnimeState => ({ ...ANIME_STILL, ...over });
const TURNS = Array.from({ length: 24 }, (_, i) => i * 15);

describe('picking an outfit', () => {
  it('never gives a bad pairing', () => {
    for (let n = 0; n < 20_000; n++) {
      const w = wish(n, { needs: n % 3 === 0 ? ['lanyard'] : [], headwear: n % 5 === 0 });
      expect(outfitProblems(pickOutfit(w), w.sex, w.hair)).toEqual([]);
    }
  });

  it('gives the same clothes for the same wish and others for another seed', () => {
    expect(pickOutfit(wish(4))).toEqual(pickOutfit(wish(4)));
    const rolls = Array.from({ length: 40 }, (_, r) => outfitKey(pickOutfit(wish(4, { seed: `roll-${r}`, like: undefined }))));
    expect(new Set(rolls).size).toBeGreaterThan(30);
  });

  it('can reach every top, but never what was cut', () => {
    const seen = new Set<TopId>(Array.from({ length: 6000 }, (_, n) => pickOutfit(wish(n, { like: undefined })).top));
    expect(seen).toEqual(new Set(TOP_IDS));
    expect(Object.keys(TOPS)).not.toContain('turtleneck');
    expect(Object.keys(ACCESSORIES)).not.toContain('badge');
  });

  it('puts a songkok only on short hair, with baju Melayu, and not over a cap', () => {
    for (let n = 0; n < 4000; n++) {
      const w = wish(n, { sex: 'm', hair: hairsOf('m')[n % 11]!, like: undefined, headwear: n % 7 === 0 });
      const o = pickOutfit(w);
      if (o.hat) expect([o.top, ['crew', 'neat', 'shaved'].includes(w.hair), w.headwear]).toEqual(['baju-melayu', true, false]);
      if (o.top === 'baju-melayu') expect(['crew', 'neat', 'shaved', 'messy', 'spiky', 'curly']).toContain(w.hair);
    }
    expect(outfitProblems({ ...pickOutfit(wish(0, { like: 'tee' })), hat: 'songkok' }, 'm', 'crew')).not.toEqual([]);
  });

  it('keeps a lanyard on whoever needs one, in the strap colour', () => {
    for (let n = 0; n < 600; n++) {
      const w = wish(n, { needs: ['lanyard'], strap: 'b23a3a' });
      const o = pickOutfit(w);
      expect(o.accessories.includes('lanyard')).toBe(hairStyle(w.hair).scarf !== true);
      expect(o.colours.strap).toBe('b23a3a');
    }
  });

  it('tells outfits apart by a key that ignores the order of accessories', () => {
    const o: AnimeOutfit = { ...pickOutfit(wish(1)), accessories: ['watch', 'tote'] };
    expect(outfitKey({ ...o, accessories: ['tote', 'watch'] })).toBe(outfitKey(o));
    expect(outfitKey({ ...o, colours: { ...o.colours, accent: RAMPS.red } })).not.toBe(outfitKey({ ...o, colours: { ...o.colours, accent: RAMPS.sky } }));
    expect(outfitShape({ ...o, colours: { ...o.colours, accent: RAMPS.red } })).toBe(outfitShape(o));
  });

  it('finds the scheme a team colour belongs to', () => {
    for (const id of SCHEME_IDS) expect(nearestScheme(RAMPS[id])).toBe(id);
  });
});

/** Every top with every bottom, the accessories taking turns. */
const WARDROBE: ReadonlyArray<readonly [string, AnimeLook]> = SEXES.flatMap((sex) => {
  const person = { ...ANIME_PRESETS[sex === 'm' ? 0 : 2]!, hair: (sex === 'm' ? 'crew' : 'pixie') as HairId, extras: [] };
  return TOP_IDS.filter((top) => suitsTop(top, sex, person.hair) && !topOf(top).original).flatMap((top, t) =>
    bottomsFor(top, sex, person.hair).map((bottom, b) => {
      const spare = ACCESSORY_IDS.filter((id) => !topOf(top).without?.includes(id) && (id !== 'watch' || topOf(top).sleeve.length < 4));
      const accessories = spare.length > 0 ? [spare[(t + b) % spare.length]!] : [];
      const outfit: AnimeOutfit = { ...pickOutfit({ seed: `${top}${bottom}`, sex, hair: person.hair, main: RAMPS.coral }), top, bottom, shoes: shoesFor(top, bottom, sex)[0]!, accessories, hat: null };
      return [`${top} with ${bottom} and ${accessories.join() || 'nothing'} (${sex})`, wearOutfit({ ...person, key: `${top}${bottom}${sex}` }, outfit)] as const;
    }),
  );
});
const cutOff = (data: Uint32Array): boolean => data.some((c, i) => c !== 0 && (i % ANIME_W === 0 || i % ANIME_W === ANIME_W - 1));

describe('wearing an outfit', () => {
  it.each(WARDROBE)('%s stays whole however it swings', (_, look) => {
    const bad = TURNS.flatMap((body) => [-3, -1, 1, 3].flatMap((sway) => [null, 0.1, 0.6].flatMap((phase) => {
      const { data } = renderAnime(look, state({ body, phase, clothSway: sway, dangle: Math.sign(sway) * 2, lean: -Math.sign(sway), dip: phase === null ? 1 : 0 }));
      return pieces(data) > 1 || cutOff(data) ? [`${body},${sway},${phase}${cutOff(data) ? ' cut off' : ''}`] : [];
    })));
    expect(bad).toEqual([]);
  });

  it('shows the main colour from every side', () => {
    for (const [name, look] of WARDROBE) {
      if (topOf(look.outfit!.top).tone) continue;
      const own = new Set(RAMPS.coral.map(rgb));
      for (const body of TURNS) expect(renderAnime(look, state({ body })).data.filter((c) => own.has(c)).length, `${name} facing ${body}`).toBeGreaterThan(6);
    }
  });

  it('holds things in its own sleeves, with nothing floating', () => {
    const poses: readonly AnimePose[] = ['drink', 'sit-read', 'carry', 'point', 'stretch', 'pingpong', 'bow', 'pet', 'hand', 'cheer'];
    const loose = WARDROBE.filter((_, i) => i % 4 === 0).flatMap(([name, look]) => poses.flatMap((pose) => TURNS.filter((body) => pieces(renderAnime(look, state({ body, pose })).data) > 1).map((body) => `${name}: ${pose} ${body}`)));
    expect(loose).toEqual([]);
  });

  it('only keeps apart the swing it can show', () => {
    const all = { clothSway: 3, dangle: 2, hairSway: 0 };
    for (const [, look] of WARDROBE) {
      const s = quantise(look, state({ body: 0, ...all }));
      const hem = bottomOf(look.outfit!.bottom).kind === 'skirt' || topOf(look.outfit!.top).tail !== undefined;
      expect(s.clothSway !== 0).toBe(hem);
      const still = renderAnime(look, state({ body: 0 })).data.join();
      if (s.dangle !== 0) expect(renderAnime(look, state({ body: 0, dangle: 2 })).data.join()).not.toBe(still);
      expect(quantise(look, state({ body: 180, ...NO_MOTION }))).toMatchObject(NO_MOTION);
    }
  });
});

describe('office looks in outfits', () => {
  it('dresses everyone but the boss from the wardrobe, in their own colour', () => {
    for (let n = 0; n < 300; n++) {
      const look = lookFor(`s${n}`, n % 2 ? { kind: 'lead' } : { kind: 'none' });
      const anime = animeLookFor(look, SEXES[n % 2]!);
      const main = look.outfit === 'blazer' ? look.outer[0] : look.top[0];
      expect(`#${anime.top[1]}`).toBe(main);
      if (anime.outfit) expect(outfitProblems(anime.outfit, anime.sex, anime.hair)).toEqual([]);
    }
  });

  it('gives a busy office many different clothes', () => {
    const shapes = Array.from({ length: 30 }, (_, n) => animeLookFor(lookFor(`busy-${n}`), SEXES[n % 2]!)).map((l) => (l.outfit ? outfitKey(l.outfit) : l.key));
    expect(new Set(shapes).size).toBe(30);
  });
});
