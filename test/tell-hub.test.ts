import { describe, expect, it } from 'vitest';
import { waited } from '../src/web/tell-hub';

describe('waiting clock (UI-F03)', () => {
  it('counts from the first frame someone waits, and resets once they stop', () => {
    expect(waited('a', false, 0)).toBeNull();
    expect(waited('a', true, 1000)).toBe(0);
    expect(waited('a', true, 43_000)).toBe(42_000);
    expect(waited('a', false, 44_000)).toBeNull();
    expect(waited('a', true, 50_000)).toBe(0);
  });
});
