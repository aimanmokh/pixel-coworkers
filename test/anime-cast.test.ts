import { describe, expect, it } from 'vitest';
import { hash, lookFor, withChoice } from '../src/web/people/look';
import type { LookChoice } from '../src/core/cast';
import type { AnimeSex } from '../src/web/anime/types';
import { animeLookFor } from '../src/web/anime-life/engine';
import { CastAllocator, distinctHeads, headKey, signature, type CastMember, type SavedPicks } from '../src/web/anime-life/cast-allocator';

const person = (id: string, sex: AnimeSex, choice?: LookChoice): CastMember => ({ id, look: withChoice(lookFor(id, { kind: 'lead' }), choice), sex, ...(choice ? { choice } : {}) });
const ids = (n: number, salt: string): string[] => Array.from({ length: n }, (_, i) => `${hash(`${salt}:${i}`).toString(16)}-${i}`);
const mixed = (n: number, salt: string): CastMember[] => ids(n, salt).map((id, i) => person(id, i % 2 ? 'f' : 'm'));
const made = (): CastAllocator => new CastAllocator(animeLookFor);
const all = (c: CastAllocator, people: readonly CastMember[], what: (l: ReturnType<typeof animeLookFor>) => string): string[] => people.map((p) => what(c.lookOf(p.id)!));

describe('no clones in the office', () => {
  it.each(['a', 'b', 'c', 'd', 'e'])('30 people get 30 different looks, the first 20 all-different heads (%s)', (salt) => {
    const people = mixed(30, salt);
    const cast = made();
    for (const p of people) cast.admit([p]);
    expect(new Set(all(cast, people, signature)).size).toBe(30);
    expect(new Set(all(cast, people.slice(0, 20), headKey)).size).toBe(20);
  });

  it.each(['m', 'f'] as const)('uses every head before any repeats (%s)', (sex) => {
    const heads = distinctHeads(sex, animeLookFor);
    const people = ids(heads + 12, `full-${sex}`).map((id) => person(id, sex));
    const cast = made();
    cast.admit(people);
    // A cap or headset rules out some cuts, which opens a few heads the plain count does not see.
    expect(new Set(all(cast, people, headKey)).size).toBeGreaterThanOrEqual(heads);
    expect(new Set(all(cast, people, signature)).size).toBe(people.length);
  });

  it('never gives a man a scarf, bun, ponytail, skirt or dress, nor a woman a beard', () => {
    const cast = made();
    const people = mixed(60, 'rules');
    cast.admit(people);
    for (const p of people) {
      const l = cast.lookOf(p.id)!;
      if (p.sex === 'm') {
        expect(['tudung', 'ponytail', 'long']).not.toContain(l.hair);
        expect(l.legs).toBe('trousers');
        expect(l.extras).not.toContain('bow');
      } else expect(l.extras).not.toContain('beard');
    }
  });

  it('keeps tops and role cues as they were', () => {
    const cast = made();
    const people = mixed(40, 'tops');
    cast.admit(people);
    for (const p of people) {
      const plain = animeLookFor(p.look, p.sex);
      expect(cast.lookOf(p.id)!.top).toEqual(plain.top);
      // A scarf takes the lanyard's place (anime/outfits/pairing.ts).
      const scarf = [cast.lookOf(p.id)!, plain].some((l) => ['tudung', 'shawl', 'sporty-tudung'].includes(l.hair));
      const strap = (l: typeof plain): boolean => l.extras.includes('lanyard') || (l.outfit?.accessories.includes('lanyard') ?? false);
      if (!scarf) expect(strap(cast.lookOf(p.id)!)).toBe(strap(plain));
    }
  });
});

describe('a look stays', () => {
  it('when others arrive and leave', () => {
    const people = mixed(30, 'stay');
    const cast = made();
    const first = people.slice(0, 15);
    cast.admit(first);
    const before = all(cast, first, signature);
    for (const p of people.slice(15)) cast.admit([p]);
    cast.release(first[3]!.id);
    const rest = first.filter((_, i) => i !== 3);
    expect(all(cast, rest, signature)).toEqual(before.filter((_, i) => i !== 3));
  });

  it('after a reload, whatever order people come back in', () => {
    let saved: SavedPicks = {};
    const memory = { load: () => saved, save: (p: SavedPicks) => void (saved = JSON.parse(JSON.stringify(p)) as SavedPicks) };
    const people = mixed(30, 'reload');
    const one = new CastAllocator(animeLookFor, memory);
    for (const p of people) one.admit([p]);
    const two = new CastAllocator(animeLookFor, memory);
    for (const p of [...people].reverse()) two.admit([p]);
    expect(all(two, people, signature)).toEqual(all(one, people, signature));
  });

  it('with no memory, the same people together get the same looks in any order', () => {
    const people = mixed(24, 'batch');
    const one = made();
    const two = made();
    one.admit(people);
    two.admit([...people].reverse());
    expect(all(two, people, signature)).toEqual(all(one, people, signature));
  });

  it('ignores broken memory', () => {
    const bad = { load: () => ({ x: { hair: 'wig', colour: 99 }, y: 4 }) as unknown as SavedPicks, save: () => undefined };
    const cast = new CastAllocator(animeLookFor, bad);
    cast.admit([person('x', 'm'), person('y', 'f')]);
    expect(cast.lookOf('x')).toBeDefined();
  });
});

describe('a look picked by hand', () => {
  const choice: LookChoice = { hair: 'tudung', hairColour: 2, skin: 1 };
  const plain = (p: CastMember): string => headKey(animeLookFor(p.look, p.sex, p.id));

  it('is never moved, and others go round it', () => {
    const cast = made();
    const picked = person('picked', 'f', choice);
    const others = ids(12, 'round').map((id) => person(id, 'f'));
    cast.admit([...others, picked]);
    expect(headKey(cast.lookOf('picked')!)).toBe(plain(picked));
    expect(all(cast, others, headKey)).not.toContain(plain(picked));
  });

  it('holds even when two people picked the same', () => {
    const cast = made();
    const a = person('p1', 'f', choice);
    const b = person('p2', 'f', choice);
    cast.admit([a, b]);
    expect(headKey(cast.lookOf('p1')!)).toBe(plain(a));
    expect(headKey(cast.lookOf('p2')!)).toBe(plain(b));
  });

  it('changes that person only, as soon as it is picked', () => {
    const cast = made();
    const people = mixed(10, 'pick');
    cast.admit(people);
    const before = all(cast, people.slice(1), signature);
    const picked: CastMember = { ...people[0]!, sex: 'f', choice, look: withChoice(people[0]!.look, choice) };
    cast.admit([picked]);
    expect(headKey(cast.lookOf(picked.id)!)).toBe(plain(picked));
    expect(all(cast, people.slice(1), signature)).toEqual(before);
  });
});

describe('a change of clothes', () => {
  it('keeps the hairstyle, its colour and the face', () => {
    const cast = made();
    const people = mixed(20, 'clothes');
    cast.admit(people);
    for (const p of people) {
      const was = cast.lookOf(p.id)!;
      const look = withChoice(p.look, { shoe: 2, team: 'teal' });
      cast.admit([{ ...p, look: { ...look, key: `${look.key}|new` } }]);
      expect(headKey(cast.lookOf(p.id)!)).toBe(headKey(was));
      expect(cast.lookOf(p.id)!.iris).toBe(was.iris);
    }
  });

  it('is drawn the same in a preview made with their seed', () => {
    const cast = made();
    const people = mixed(40, 'preview');
    cast.admit(people);
    for (const p of people) expect(headKey(animeLookFor(cast.wornBy(p.id)!, p.sex, cast.seedOf(p.id)))).toBe(headKey(cast.lookOf(p.id)!));
  });
});

describe('passers-by', () => {
  it('avoid the heads inside where they can, and never take one from an insider', () => {
    const insiders = mixed(16, 'in');
    const outside = mixed(10, 'out').map((p) => ({ ...p, outside: true }));
    const cast = made();
    cast.admit(outside);
    cast.admit(insiders);
    const alone = made();
    alone.admit(insiders);
    expect(all(cast, insiders, signature)).toEqual(all(alone, insiders, signature));
    const later = made();
    later.admit(insiders);
    later.admit(outside);
    const inside = new Set(all(later, insiders, headKey));
    expect(all(later, outside, headKey).filter((h) => inside.has(h))).toEqual([]);
  });

  it('are never saved', () => {
    let saved: SavedPicks = {};
    const cast = new CastAllocator(animeLookFor, { load: () => ({}), save: (p) => void (saved = p) });
    cast.admit([{ ...person('walker', 'm'), outside: true }, person('worker', 'm')]);
    expect(Object.keys(saved)).toEqual(['worker']);
  });
});

it('a longer list of hairstyles gives more heads', () => {
  expect(distinctHeads('m', animeLookFor, ['curly'])).toBeGreaterThanOrEqual(8);
  expect(distinctHeads('m', animeLookFor, ['curly', 'short'])).toBeGreaterThan(distinctHeads('m', animeLookFor, ['curly']));
  expect(distinctHeads('m', animeLookFor, ['tudung'])).toBe(0);
});
