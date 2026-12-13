import { describe, expect, it } from 'vitest';
import { focusLeads, rosterHovered, setRosterHovered } from '../src/web/roster-hover';

const lead = (sid: string) => ({ sid, parent: null });
const hire = (sid: string, parent: string) => ({ sid, parent });

describe('the task card follows your attention (PPL-12)', () => {
  const leads = [lead('a'), lead('b')];
  const all = [...leads, hire('h1', 'b')];

  it('shows no card when nobody is hovered or followed', () => {
    expect(focusLeads(leads, all, [null, ''])).toEqual([]);
  });

  it('shows the hovered lead only', () => {
    expect(focusLeads(leads, all, ['a']).map((l) => l.sid)).toEqual(['a']);
  });

  it('shows a helper’s lead when the helper is followed', () => {
    expect(focusLeads(leads, all, [null, 'h1']).map((l) => l.sid)).toEqual(['b']);
  });
});

describe('the hovered roster row (F04)', () => {
  it('remembers and clears the hovered sid', () => {
    setRosterHovered('x');
    expect(rosterHovered()).toBe('x');
    setRosterHovered(null);
    expect(rosterHovered()).toBeNull();
  });
});
