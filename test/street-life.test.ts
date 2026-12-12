import { describe, expect, it } from 'vitest';
import { ROWS } from '../src/core/office';
import { walkerAt } from '../src/web/street-life';

describe('passers-by', () => {
  it('walk along the pavement, never on the road', () => {
    for (let t = 0; t < 200_000; t += 997) {
      for (let k = 0; k < 5; k++) {
        const w = walkerAt(k, t);
        if (!w) continue;
        expect(w.y).toBeGreaterThanOrEqual(ROWS + 2);
        expect(w.y).toBeLessThan(ROWS + 3);
      }
    }
  });

  it('are a different person on each pass', () => {
    const seen = new Set<string>();
    for (let t = 0; t < 600_000; t += 1000) {
      const w = walkerAt(0, t);
      if (w) seen.add(w.sid);
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it('move steadily in the direction they face', () => {
    for (let t = 0; t < 100_000; t += 500) {
      const a = walkerAt(2, t);
      const b = walkerAt(2, t + 100);
      if (!a || !b || a.sid !== b.sid) continue;
      expect(Math.sign(b.x - a.x)).toBe(a.dir === 'right' ? 1 : -1);
    }
  });
});
