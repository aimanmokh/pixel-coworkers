import { describe, expect, it } from 'vitest';
import { preferredName, uniqueName } from '../src/web/character';

describe('names', () => {
  it('keeps a session on the same name every time', () => {
    expect(preferredName('session-a')).toBe(preferredName('session-a'));
  });

  it('never gives two people in the office the same name', () => {
    const taken = new Set<string>();
    for (let i = 0; i < 40; i++) taken.add(uniqueName(`s${i}`, taken));
    expect(taken.size).toBe(40);
  });

  it('uses the preferred name when it is free', () => {
    expect(uniqueName('x', new Set())).toBe(preferredName('x'));
  });
});
