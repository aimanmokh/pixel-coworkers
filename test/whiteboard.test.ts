import { describe, expect, it } from 'vitest';
import { BOARD_ROWS, boardContent, boardCount, boardRows, fitText, onWallSlope, rowWindow } from '../src/web/whiteboard';
import { Progress } from '../src/core/progress';

const t = (text: string, status: 'pending' | 'in_progress' | 'completed') => ({ text, status });

describe('the whiteboard plan (client: big, real todo rows with ticks)', () => {
  const todos = [t('Find coupon bug', 'completed'), t('Apply discount', 'in_progress'), t('Fix rounding', 'pending'), t('All tests green', 'pending')];

  it('writes the real todo rows, in plan order, each with its mark', () => {
    const rows = boardRows(todos);
    expect(rows.map((r) => r.text)).toEqual(['Find coupon bug', 'Apply discount', 'Fix rounding']);
    expect(rows.map((r) => r.mark)).toEqual(['done', 'doing', 'todo']);
  });

  it('shows three rows, keeping the task in hand in view with the one before it', () => {
    expect(BOARD_ROWS).toBe(3);
    const long = Array.from({ length: 10 }, (_, i) => t(`task ${i}`, i < 6 ? 'completed' : i === 6 ? 'in_progress' : 'pending'));
    expect(rowWindow(long)).toBe(5);
    expect(boardRows(long).map((r) => r.text)).toEqual(['task 5', 'task 6', 'task 7']);
    const done = Array.from({ length: 10 }, (_, i) => t(`task ${i}`, 'completed'));
    expect(boardRows(done).map((r) => r.text)).toEqual(['task 7', 'task 8', 'task 9']);
  });

  it('counts what is done, or says there is no plan', () => {
    expect(boardCount(todos)).toBe('1/4');
    expect(boardCount([])).toBe('');
    expect(boardRows([])).toEqual([]);
  });

  it('flags a task just ticked off so its tick can flash', () => {
    const rows = boardRows(todos, { doneAt: (x) => (x === 'Find coupon bug' ? 1000 : null), now: 1300 });
    expect(rows[0]!.fresh).toBe(true);
    expect(boardRows(todos, { doneAt: () => 1000, now: 9000 })[0]!.fresh).toBe(false);
  });

  it('cuts a row that does not fit with an ellipsis, never mid-board', () => {
    const measure = (s: string): number => s.length * 4;
    expect(fitText('short', 40, measure)).toBe('short');
    const cut = fitText('a very long task description indeed', 40, measure);
    expect(cut.endsWith('…')).toBe(true);
    expect(measure(cut)).toBeLessThanOrEqual(40);
  });

  it('slants along the back wall: one pixel down for every two across', () => {
    expect(onWallSlope(0, 0)).toEqual([0, 0]);
    expect(onWallSlope(5, 2)).toEqual([5, 4]);
    expect(onWallSlope(6, 0)).toEqual([6, 3]);
  });
});

describe('the whiteboard with no plan: the lead helpers', () => {
  const m = (label: string, state: 'working' | 'done' | 'failed') => ({ id: label, label, role: 'Explore', state });

  it('lists the helpers as rows, a check for done and a play mark for running, with a done count', () => {
    const c = boardContent([], [m('Map the parser', 'done'), m('Review routes', 'working')]);
    expect(c.rows.map((r) => [r.glyph, r.text])).toEqual([['✓', 'Map the parser'], ['▶', 'Review routes']]);
    expect(c.rows.map((r) => r.mark)).toEqual(['done', 'doing']);
    expect(c.count).toBe('1/2');
  });

  it('keeps the running helpers in view when there are more than fit', () => {
    const team = [m('a', 'done'), m('b', 'done'), m('c', 'done'), m('d', 'working'), m('e', 'working')];
    expect(boardContent([], team).rows.map((r) => r.text)).toEqual(['c', 'd', 'e']);
  });

  it('marks a failed helper with a cross', () => {
    expect(boardContent([], [m('x', 'failed')]).rows[0]?.glyph).toBe('✗');
  });

  it('prefers the todos when there are any, and is blank with neither', () => {
    const c = boardContent([t('Plan it', 'pending')], [m('helper', 'working')]);
    expect(c.rows.map((r) => r.text)).toEqual(['Plan it']);
    expect(c.rows[0]?.glyph).toBeUndefined();
    expect(boardContent([], [])).toEqual({ rows: [], count: '' });
  });
});

describe('whose plan goes on the board', () => {
  it('takes the latest todo list, else the lead who hired helpers most recently', () => {
    const p = new Progress();
    expect(p.boardPlan()).toEqual({ boardTodos: [], boardTeam: [] });
    p.apply({ t: 'subagent_start', sid: 'h1', ts: 0, parent: 'lead', label: 'Research', role: 'Explore' }, 1);
    expect(p.boardPlan().boardTeam.map((x) => x.label)).toEqual(['Research']);
    p.apply({ t: 'todos', sid: 'other', ts: 0, items: [t('Write it', 'pending')] }, 2);
    expect(p.boardPlan()).toMatchObject({ boardTodos: [{ text: 'Write it' }], boardTeam: [] });
  });
});
