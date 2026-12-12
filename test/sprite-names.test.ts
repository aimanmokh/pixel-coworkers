import { describe, expect, it } from 'vitest';
import { SPRITE_SETS } from '../src/web/sprites/index';

/**
 * A sprite name defined in two sets is a trap: the later set silently wins, so an edit to the
 * other copy never shows. Older clashes outside the lobby are listed here until their owners
 * remove them; any new clash fails with its name.
 */
const KNOWN_CLASHES: ReadonlySet<string> = new Set([
  'iso-chair',
  'iso-bookshelf',
  'iso-server-rack',
  'iso-wall-clock',
  'iso-wall-frame',
  'iso-fridge',
  'iso-vending',
  'iso-floor-lamp',
  'iso-lockers',
  'iso-streetlamp',
  'iso-tree',
  'iso-tree-b',
  'iso-tree-blossom',
  'iso-tree-bare',
  'iso-bin-street',
]);

function clashes(): string[] {
  const seen = new Map<string, number>();
  for (const set of SPRITE_SETS) for (const s of set.sprites) seen.set(s.name, (seen.get(s.name) ?? 0) + 1);
  return [...seen].filter(([, n]) => n > 1).map(([name]) => name).sort();
}

describe('sprite names', () => {
  it('has no new names defined in two sets', () => {
    expect(clashes().filter((n) => !KNOWN_CLASHES.has(n))).toEqual([]);
  });

  it('keeps the known list honest (drop a name once its clash is gone)', () => {
    const now = new Set(clashes());
    expect([...KNOWN_CLASHES].filter((n) => !now.has(n))).toEqual([]);
  });

  it('defines the lobby pieces once', () => {
    for (const name of ['iso-coatrack', 'iso-arcade']) expect(clashes()).not.toContain(name);
  });
});
