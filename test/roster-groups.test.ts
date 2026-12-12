import { describe, expect, it } from 'vitest';
import { rosterRows } from '../src/web/roster-groups';

const lead = (sid: string) => ({ sid, parent: null, waiting: false });
const hire = (sid: string, parent: string, waiting = false) => ({ sid, parent, waiting });

describe('roster grouping', () => {
  const list = [lead('a'), hire('a1', 'a'), hire('a2', 'a'), hire('a3', 'a', true), lead('b'), lead('c'), hire('c1', 'c')];

  it('collapses hires under their lead behind one team row', () => {
    const rows = rosterRows(list, new Set());
    expect(rows.map((r) => (r.kind === 'agent' ? r.item.sid : `team:${r.lead}:${r.count}`))).toEqual(['a', 'team:a:3', 'a3', 'b', 'c', 'team:c:1']);
  });

  it('always shows a hire who needs you, even when collapsed', () => {
    const rows = rosterRows(list, new Set());
    expect(rows.some((r) => r.kind === 'agent' && r.item.sid === 'a3')).toBe(true);
  });

  it('expands a team when asked', () => {
    const rows = rosterRows(list, new Set(['a']));
    expect(rows.filter((r) => r.kind === 'agent').map((r) => r.kind === 'agent' && r.item.sid)).toEqual(['a', 'a1', 'a2', 'a3', 'b', 'c']);
    expect(rows.find((r) => r.kind === 'team' && r.lead === 'a')).toMatchObject({ open: true, count: 3 });
  });

  it('lists hires whose lead has left at the end', () => {
    const rows = rosterRows([lead('a'), hire('x1', 'gone')], new Set());
    expect(rows.map((r) => r.kind === 'agent' && r.item.sid)).toEqual(['a', 'x1']);
  });
});
