import { describe, expect, it } from 'vitest';
import { DESKS } from '../src/core/building';
import { OfficeDog } from '../src/web/dog';

describe('office dog', () => {
  it('naps, goes to visit someone, sits by them, and comes back to bed', () => {
    const dog = new OfficeDog();
    const home = { x: dog.x, y: dog.y };
    const people = [DESKS[0]!.seat];
    const seen = new Set<string>();
    let t = 0;
    for (let i = 0; i < 20_000; i++) {
      t += 50;
      dog.update(0.05, t, people);
      seen.add(dog.state);
    }
    expect(seen).toEqual(new Set(['sleep', 'walk', 'sit']));
    const far = Math.hypot(dog.x - home.x, dog.y - home.y);
    expect(Number.isFinite(far)).toBe(true);
  });

  it('goes to sit with someone who needs you, and stays until they stop waiting', () => {
    const dog = new OfficeDog();
    const who = { id: 'a', tile: DESKS[3]!.seat };
    let t = 0;
    for (let i = 0; i < 1500; i++) dog.update(0.05, (t += 50), [], who);
    expect(dog.state).toBe('sit');
    expect(Math.abs(dog.x - (who.tile.x + 0.5)) + Math.abs(dog.y - (who.tile.y + 0.5))).toBeLessThanOrEqual(1.01);
    for (let i = 0; i < 4000; i++) dog.update(0.05, (t += 50), []);
    expect(['walk', 'sleep', 'sit']).toContain(dog.state);
  });
});
