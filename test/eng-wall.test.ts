import { describe, expect, it } from 'vitest';
import { PIN_H, PIN_W, pinCards } from '../src/web/eng-wall';

const file = (name: string, edits: number, added = 0): { name: string; reads: number; edits: number; added: number; removed: number } => ({ name, reads: 1, edits, added, removed: 0 });

describe('the pinboard', () => {
  it('pins a card per touched file, at most six, all on the board', () => {
    const cards = pinCards(Array.from({ length: 9 }, (_, i) => file(`f${i}.ts`, 1)), 'none');
    expect(cards).toHaveLength(6);
    for (const c of cards) {
      expect(c.x).toBeGreaterThan(0);
      expect(c.y).toBeGreaterThan(0);
      expect(c.x + 9).toBeLessThan(PIN_W);
      expect(c.y + 6).toBeLessThan(PIN_H);
    }
  });

  it('colours the pins of edited files by the last build, and reads stay grey', () => {
    const cards = pinCards([file('a.ts', 2, 40), file('b.ts', 0)], 'fail');
    expect(cards[0]!.pin).toBe('#e05d5d');
    expect(cards[0]!.lines).toHaveLength(2);
    expect(cards[1]!.pin).toBe('#a3aebb');
    expect(pinCards([file('a.ts', 1)], 'pass')[0]!.pin).toBe('#55d68a');
  });
});
