import { describe, expect, it } from 'vitest';
import { canHighFive, pairAt } from '../src/web/character-types';

describe('two-person moments', () => {
  it('plays only between its start and end', () => {
    const p = { kind: 'highfive' as const, from: 1000, until: 2100 };
    expect(pairAt(p, 999)).toBeNull();
    expect(pairAt(p, 1000)).toBe('highfive');
    expect(pairAt(p, 2100)).toBeNull();
    expect(pairAt(null, 1500)).toBeNull();
  });
  it('needs both people still and within reach for a high-five', () => {
    expect(canHighFive(0, 0, 20, 0, true, 24)).toBe(true);
    expect(canHighFive(0, 0, 60, 0, true, 24)).toBe(false);
    expect(canHighFive(0, 0, 20, 0, false, 24)).toBe(false);
  });
});
