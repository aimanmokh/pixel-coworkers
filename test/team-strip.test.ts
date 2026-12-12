import { describe, expect, it } from 'vitest';
import { helperTone, teamSummary, STRIP_MAX } from '../src/web/team-strip';

const h = (over: Partial<Parameters<typeof helperTone>[0]> = {}) => ({ waiting: false, member: 'working' as const, failing: false, ...over });

describe('one square per helper on the team row', () => {
  it('says "needs you" first, then failure, then done, then working', () => {
    expect(helperTone(h({ waiting: true, member: 'failed' }))).toBe('needs');
    expect(helperTone(h({ member: 'failed' }))).toBe('error');
    expect(helperTone(h({ failing: true }))).toBe('error');
    expect(helperTone(h({ member: 'done' }))).toBe('done');
    expect(helperTone(h())).toBe('working');
  });

  it('counts a helper whose report is done as finished, even while it is still walking back (UI-28)', () => {
    const s = teamSummary([h(), h({ member: 'done' }), h({ member: 'done' }), h({ waiting: true })]);
    expect(s.busy).toBe(2);
    expect(s.tones).toEqual(['needs', 'working', 'done', 'done']);
  });

  it('orders squares by urgency so "needs you" is always visible, and caps them with an overflow count', () => {
    const many = Array.from({ length: STRIP_MAX + 3 }, () => h());
    const s = teamSummary([...many, h({ waiting: true })]);
    expect(s.tones[0]).toBe('needs');
    expect(s.tones).toHaveLength(STRIP_MAX);
    expect(s.more).toBe(4);
  });

  it('treats a helper the progress tracker does not know as working', () => {
    expect(helperTone(h({ member: null }))).toBe('working');
  });
});
