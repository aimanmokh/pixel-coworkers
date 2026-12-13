import { describe, expect, it } from 'vitest';
import { BOARD_ROWS, boardCount, boardRows, fitText, onWallSlope, rowWindow } from '../src/web/whiteboard';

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
