import { describe, expect, it } from 'vitest';
import { Crowd } from '../src/core/crowd';
import type { Tile } from '../src/core/path';
import type { SimContext } from '../src/web/character';
import { BOSS_ID, claimNext, type Yielding } from '../src/web/character-walk';

/** Two people in a corridor at y 15: `me` at x 10 heading +x, the other on x 11. */
function corridor(otherNext: Tile | null, otherArrived: boolean): { sim: SimContext; y: Yielding; me: Parameters<typeof claimNext>[1] } {
  const crowd = new Crowd();
  crowd.place('me', { x: 10, y: 15 });
  crowd.place('other', { x: 11, y: 15 });
  const other = { x: 0, y: 0, arrived: () => otherArrived, nextStep: () => otherNext, isStillOrStuck: () => otherArrived };
  const sim = { crowd, locate: (id: string) => (id === 'other' ? other : undefined) } as unknown as SimContext;
  const path = [{ x: 11, y: 15 }, { x: 12, y: 15 }, { x: 13, y: 15 }];
  return { sim, y: { blockedSince: null, rerouted: 0 }, me: { sid: 'me', tile: { x: 10, y: 15 }, path, lookAt: () => undefined } };
}

describe('making way', () => {
  it('keeps in step behind someone walking the same way, without dodging or squeezing', () => {
    const { sim, y, me } = corridor({ x: 12, y: 15 }, false);
    for (const t of [0, 700, 1300, 2000, 4000]) {
      const r = claimNext(y, me, { x: 11, y: 15 }, t, sim);
      expect(r.ok).toBe(false);
      expect(r.path).toBeUndefined();
    }
  });

  it('squeezes past someone standing still in the way, in the end', () => {
    const { sim, y, me } = corridor(null, true);
    claimNext(y, me, { x: 11, y: 15 }, 0, sim);
    expect(claimNext(y, me, { x: 11, y: 15 }, 1600, sim).ok).toBe(true);
  });
});

describe('after a squeeze', () => {
  it('keeps going off a tile shared with someone, even behind a walker going the same way', () => {
    const { sim, y, me } = corridor({ x: 12, y: 15 }, false);
    sim.crowd.place('third', { x: 10, y: 15 });
    expect(claimNext(y, me, { x: 11, y: 15 }, 0, sim).ok).toBe(true);
  });
});

describe('making way for the boss', () => {
  it('never squeezes past the boss standing in the way: waits (or goes round) instead', () => {
    const crowd = new Crowd();
    crowd.place('me', { x: 10, y: 15 });
    crowd.place(BOSS_ID, { x: 11, y: 15 });
    const sim = { crowd, locate: () => undefined } as unknown as SimContext;
    const y: Yielding = { blockedSince: null, rerouted: 0 };
    const me = { sid: 'me', tile: { x: 10, y: 15 }, path: [{ x: 11, y: 15 }], lookAt: () => undefined };
    for (const t of [0, 700, 1600, 4000, 20_000]) expect(claimNext(y, me, { x: 11, y: 15 }, t, sim).ok).toBe(false);
  });
});

describe('a tile claimed and not stepped into after all', () => {
  it('is free again for the boss once the walk is dropped', () => {
    const crowd = new Crowd();
    crowd.place('me', { x: 10, y: 15 });
    expect(crowd.tryStep('me', { x: 11, y: 15 })).toBe(true);
    crowd.unclaim('me');
    expect(crowd.tryStep(BOSS_ID, { x: 11, y: 15 })).toBe(true);
    expect(crowd.isOccupied({ x: 10, y: 15 }, BOSS_ID)).toBe(true);
  });

  it('someone sharing a tile after a squeeze still never steps onto the boss', () => {
    const crowd = new Crowd();
    for (const [id, x] of [['me', 10], ['third', 10], [BOSS_ID, 11]] as const) crowd.place(id, { x, y: 15 });
    const sim = { crowd, locate: () => undefined } as unknown as SimContext;
    const me = { sid: 'me', tile: { x: 10, y: 15 }, path: [{ x: 11, y: 15 }], lookAt: () => undefined };
    expect(claimNext({ blockedSince: null, rerouted: 0 }, me, { x: 11, y: 15 }, 0, sim).ok).toBe(false);
  });
});
