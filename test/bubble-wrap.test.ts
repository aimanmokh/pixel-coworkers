import { describe, expect, it } from 'vitest';
import { wrap } from '../src/web/bubble-draw';

describe('bubble text wrapping (UI-25)', () => {
  it('balances lines instead of leaving one word alone on the last line', () => {
    const lines = wrap('Research angle: Competitor teardown. Report three concrete ideas.', 34, 4);
    expect(lines).toHaveLength(3);
    expect(lines.at(-1)!.split(' ').length).toBeGreaterThanOrEqual(2);
    expect(lines.join(' ')).toBe('Research angle: Competitor teardown. Report three concrete ideas.');
  });

  it('keeps a short text on one line', () => {
    expect(wrap('Found it', 30, 3)).toEqual(['Found it']);
  });

  it('still cuts an over-long text with an ellipsis on the last line', () => {
    const lines = wrap('one two three four five six seven eight nine ten eleven twelve thirteen fourteen', 12, 2);
    expect(lines).toHaveLength(2);
    expect(lines[1]!.endsWith('…')).toBe(true);
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(12);
  });
});
