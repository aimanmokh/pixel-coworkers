import { describe, expect, it } from 'vitest';
import { boardLines, onWallSlope } from '../src/web/whiteboard';

const t = (text: string, status: 'pending' | 'in_progress' | 'completed') => ({ text, status });

describe('whiteboard plan', () => {
  it('heads the board with progress and lists what is happening first', () => {
    const lines = boardLines([t('Find coupon bug', 'completed'), t('Apply discount before tax', 'in_progress'), t('Fix rounding', 'pending'), t('All tests green', 'pending')], 14, 3);
    expect(lines.header).toBe('PLAN 1/4');
    expect(lines.items.map((l) => [l.mark, l.text])).toEqual([
      ['doing', 'APPLY DISCOUN…'],
      ['todo', 'FIX ROUNDING'],
      ['todo', 'ALL TESTS GRE…'],
    ]);
  });
  it('shows finished tasks once nothing else is left, and an empty board says so', () => {
    expect(boardLines([t('Ship it', 'completed')], 14, 3).items).toEqual([{ mark: 'done', text: 'SHIP IT' }]);
    expect(boardLines([], 14, 3)).toEqual({ header: 'NO PLAN YET', items: [] });
  });
  it('slants text along the back wall: one pixel down for every two across', () => {
    expect(onWallSlope(0, 0)).toEqual([0, 0]);
    expect(onWallSlope(5, 2)).toEqual([5, 4]);
    expect(onWallSlope(6, 0)).toEqual([6, 3]);
  });
});

describe('ticking off the plan', () => {
  const todos = [t('Write tests', 'completed'), t('Fix rounding', 'in_progress'), t('Docs', 'pending'), t('Ship', 'pending')];

  it('keeps a task just ticked off at the top of the board while the marker strikes it through', () => {
    const doneAt = (text: string): number | null => (text === 'Write tests' ? 1000 : null);
    const lines = boardLines(todos, 14, 3, { doneAt, now: 1300 });
    expect(lines.items[0]).toEqual({ mark: 'done', text: 'WRITE TESTS', fresh: 0.5 });
    expect(lines.items.map((l) => l.mark)).toEqual(['done', 'doing', 'todo']);
  });

  it('lets it settle below the open tasks once the stroke is long done', () => {
    const lines = boardLines(todos, 14, 3, { doneAt: () => 1000, now: 9000 });
    expect(lines.items.map((l) => l.mark)).toEqual(['doing', 'todo', 'todo']);
  });
});
