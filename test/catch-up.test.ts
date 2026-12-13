import { describe, expect, it } from 'vitest';
import { settleNewcomers } from '../src/web/catch-up';
import type { Character } from '../src/web/character';
import type { SimContext } from '../src/web/character-types';

function stub(sid: string) {
  const calls: unknown[][] = [];
  const c = {
    sid,
    desk: 3,
    homeSeated: true,
    hiddenUntil: 9_000,
    seat: () => ({ x: 4, y: 5, face: 'up' as const }),
    relocate: (...args: unknown[]) => void calls.push(args),
  };
  return { c: c as unknown as Character, calls };
}

describe('a late joiner meets the office already at work (PPL-14)', () => {
  it('puts the newcomers straight at their own place, shown at once', () => {
    const sim = {} as SimContext;
    const fresh = stub('new');
    settleNewcomers([fresh.c], new Set(), 100, sim);
    expect(fresh.calls).toEqual([[{ x: 4, y: 5, face: 'up' }, 3, true, sim]]);
    expect(fresh.c.hiddenUntil).toBe(100);
  });

  it('leaves people who were already here alone', () => {
    const old = stub('old');
    settleNewcomers([old.c], new Set(['old']), 100, {} as SimContext);
    expect(old.calls).toEqual([]);
    expect(old.c.hiddenUntil).toBe(9_000);
  });
});
