import { describe, expect, it } from 'vitest';
import { BOSS_EYES, BUSY_EYES, FREE_EYES, Watch, type Reason, type Rules, type Seen } from '../src/web/anime-life/watch';

/** Facing +x on the floor, which is 45 degrees on the screen's ground. */
const ME = { id: 'me', x: 0, y: 0, room: 'studio', facing: 45 };
const at = (id: string, x: number, y: number, reason: Reason = 'near', room = 'studio'): Seen => ({ id, x, y, room, reason });

/** Whom they look at, every 50 ms. */
function run(people: (i: number) => readonly Seen[], ms: number, rules: Rules = BOSS_EYES, w = new Watch(0), from = 0): (string | null)[] {
  return Array.from({ length: ms / 50 }, (_, i) => w.look(from + i * 50, ME, rules, people(i))?.id ?? null);
}
const still = (...people: Seen[]) => (): readonly Seen[] => people;
const changes = (seen: readonly (string | null)[]): number => seen.filter((id, i) => i > 0 && id !== seen[i - 1]).length;

describe('whom a head turns to', () => {
  it('looks at someone near for a moment, lets them be, and looks again later', () => {
    const seen = run(still(at('a', 20, 0)), 12_000);
    expect(seen[0]).toBe('a');
    expect(seen[80]).toBeNull();
    expect(seen.lastIndexOf('a')).toBeGreaterThan(140);
  });

  it('follows a conversation from one speaker to the other', () => {
    const w = new Watch(0);
    const talk = (who: string) => still(at('a', 30, 10, who === 'a' ? 'speaking' : 'near'), at('b', 30, -10, who === 'b' ? 'speaking' : 'near'));
    expect(run(talk('a'), 1500, BOSS_EYES, w).at(-1)).toBe('a');
    expect(run(talk('b'), 1500, BOSS_EYES, w, 1500).at(-1)).toBe('b');
    expect(run(talk('a'), 1500, BOSS_EYES, w, 3000).at(-1)).toBe('a');
  });

  it('shares its looks when two speak at once', () => {
    expect(new Set(run(still(at('a', 50, 10, 'speaking'), at('b', 50, -10, 'speaking')), 8000))).toEqual(new Set(['a', 'b']));
  });

  it('a speaker comes before a raised hand, and that before whoever is near', () => {
    const [near, hand, speaker] = [at('near', 16, 0), at('hand', 40, 5, 'waiting'), at('speaker', 60, 0, 'speaking')];
    expect(run(still(near, hand, speaker), 50)[0]).toBe('speaker');
    expect(run(still(near, hand), 50)[0]).toBe('hand');
  });

  it('never darts about, however fast people take turns', () => {
    expect(changes(run((i) => [at('a', 30, 10, i % 2 ? 'speaking' : 'near'), at('b', 30, -10, i % 2 ? 'near' : 'speaking')], 5000))).toBeLessThan(7);
  });

  it('sees nobody behind, far away or through a wall', () => {
    expect(run(still(at('behind', -20, 0)), 50)[0]).toBeNull();
    expect(run(still(at('far', 200, 0, 'speaking')), 50)[0]).toBeNull();
    expect(run(still(at('next door', 20, 0, 'near', 'library')), 50)[0]).toBeNull();
    expect(run(still(at('me', 20, 0)), 50)[0]).toBeNull();
  });

  it('takes a moment of its own to look up', () => {
    const seen = run(still(at('boss', 30, 0, 'boss')), 1000, FREE_EYES, new Watch(300));
    expect(seen.indexOf('boss')).toBe(6);
  });

  it('people who are free keep an eye on the boss; people at work look up and go back to it', () => {
    const share = (rules: Rules): number => run(still(at('boss', 30, 0, 'boss')), 30_000, rules).filter((id) => id === 'boss').length / 600;
    expect(share(FREE_EYES)).toBeGreaterThan(0.6);
    expect(share(BUSY_EYES)).toBeGreaterThan(0.15);
    expect(share(BUSY_EYES)).toBeLessThan(0.4);
  });
});
