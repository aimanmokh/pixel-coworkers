import { describe, expect, it } from 'vitest';
import { startFrom } from '../src/server/sources';

describe('where a session is followed from', () => {
  it('reads a session born after start from the beginning', () => {
    expect(startFrom(undefined, true)).toBe('start');
  });
  it('joins an older session at its end', () => {
    expect(startFrom(undefined, false)).toBe('end');
  });
  it('resumes a session it followed before at the same place, never from the start', () => {
    expect(startFrom(1234, true)).toBe(1234);
    expect(startFrom(1234, false)).toBe(1234);
  });
});
