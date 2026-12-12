import { describe, expect, it } from 'vitest';
import { canHighFive, pairAt, timeToLeave } from '../src/web/character-types';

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

describe('going home', () => {
  it('leaves at once when the session closed, else after a long quiet spell (live only)', () => {
    expect(timeToLeave({ live: true, ended: true, quietMs: 0, leaveAfterMs: 1000 })).toBe(true);
    expect(timeToLeave({ live: true, ended: false, quietMs: 999, leaveAfterMs: 1000 })).toBe(false);
    expect(timeToLeave({ live: true, ended: false, quietMs: 1001, leaveAfterMs: 1000 })).toBe(true);
    expect(timeToLeave({ live: false, ended: true, quietMs: 5000, leaveAfterMs: 1000 })).toBe(false);
  });
});
