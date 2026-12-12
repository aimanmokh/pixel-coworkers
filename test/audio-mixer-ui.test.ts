import { describe, expect, it } from 'vitest';
import { CHANNELS, levelOf, percent } from '../src/web/audio/mixer-ui';
import { CATEGORIES, DEFAULT_MIX, parseMix, withLevel } from '../src/web/audio/mix-rules';

describe('mixer popover', () => {
  it('has a master and one slider per category, master first', () => {
    expect(CHANNELS.map((c) => c.id)).toEqual(['master', ...CATEGORIES]);
    for (const c of CHANNELS) expect(c.hint.length).toBeGreaterThan(3);
  });

  it('shows each level as a percentage', () => {
    expect(percent(0.35)).toBe('35%');
    expect(levelOf(DEFAULT_MIX, 'master')).toBe(DEFAULT_MIX.master);
    expect(levelOf(DEFAULT_MIX, 'street')).toBe(0.4);
  });

  it('round-trips settings through what it saves', () => {
    const changed = { ...withLevel(withLevel(DEFAULT_MIX, 'office', 0.25), 'master', 0.6), importantOnly: true };
    expect(parseMix(JSON.stringify(changed))).toEqual(changed);
  });
});
