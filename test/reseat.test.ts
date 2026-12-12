import { describe, expect, it } from 'vitest';
import type { Slot } from '../src/core/office';
import { reseat } from '../src/core/reseat';

const spot = (x: number): Slot => ({ x, y: 1, face: 'up' });

describe('re-seating everyone after the office is rearranged', () => {
  it('keeps leads at their desk number when it still exists', () => {
    const s = reseat([{ sid: 'a', desk: 2 }, { sid: 'b', desk: 0 }], [], 4, []);
    expect(s.desks).toEqual(new Map([['a', 2], ['b', 0]]));
    expect(s.out).toEqual([]);
  });

  it('moves leads whose desk is gone to the first free desk', () => {
    const s = reseat([{ sid: 'a', desk: 9 }, { sid: 'b', desk: 0 }], [], 4, []);
    expect(s.desks.get('a')).toBe(1);
  });

  it('sends whoever does not fit outside to wait', () => {
    const s = reseat([{ sid: 'a', desk: 0 }, { sid: 'b', desk: 5 }, { sid: 'c', desk: 6 }], ['h1', 'h2'], 2, [spot(1)]);
    expect([...s.desks.keys()]).toEqual(['a', 'b']);
    expect(s.spots.get('h1')).toEqual(spot(1));
    expect(s.out).toEqual(['c', 'h2']);
  });
});
