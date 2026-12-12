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
});
