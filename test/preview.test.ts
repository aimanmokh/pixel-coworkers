import { describe, expect, it } from 'vitest';
import { forcedHour } from '../src/web/preview';

describe('?hour= preview', () => {
  it('reads an hour of the day, with minutes as a fraction', () => {
    expect(forcedHour('?hour=13')).toBe(13);
    expect(forcedHour('?hour=21.5&weather=rain')).toBe(21.5);
    expect(forcedHour('?token=x&hour=0')).toBe(0);
  });
  it('ignores anything that is not a real hour', () => {
    for (const q of ['', '?hour=', '?hour=24', '?hour=-1', '?hour=noon', '?hour=1e3', '?hour=NaN']) expect(forcedHour(q)).toBeNull();
  });
});
