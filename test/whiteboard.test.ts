import { describe, expect, it } from 'vitest';
import { BOARD_M, boardSummary, boardSpan, onWallSlope, summaryPixels } from '../src/web/whiteboard';
import { PX_PER_M } from '../src/web/scale-spec';

const t = (text: string, status: 'pending' | 'in_progress' | 'completed') => ({ text, status });

describe('whiteboard plan summary (round 2: one line, no huge cut-off text)', () => {
  const todos = [t('Find coupon bug', 'completed'), t('Apply discount', 'in_progress'), t('Fix rounding', 'pending'), t('All tests green', 'pending')];

  it('sums the plan up in one short line and one mark per task, in plan order', () => {
    const s = boardSummary(todos);
    expect(s.text).toBe('PLAN 1/4');
    expect(s.marks.map((m) => m.mark)).toEqual(['done', 'doing', 'todo', 'todo']);
  });

  it('says so when there is no plan, and when it is all done', () => {
    expect(boardSummary([])).toEqual({ text: 'NO PLAN', marks: [] });
    expect(boardSummary([t('Ship it', 'completed')]).text).toBe('DONE 1/1');
  });

  it('flags a task just ticked off so its mark can flash', () => {
    const s = boardSummary(todos, { doneAt: (x) => (x === 'Find coupon bug' ? 1000 : null), now: 1300 });
    expect(s.marks[0]).toEqual({ mark: 'done', fresh: true });
    expect(boardSummary(todos, { doneAt: () => 1000, now: 9000 }).marks[0]).toEqual({ mark: 'done', fresh: false });
  });

  it('caps the marks so they fit the board', () => {
    const many = Array.from({ length: 30 }, (_, i) => t(`task ${i}`, 'pending'));
    expect(boardSummary(many).marks).toHaveLength(8);
  });

  it('is about 2 m wide and 1 m tall, centred on its wall span', () => {
    expect(BOARD_M).toEqual({ w: 2.2, h: 1 });
    expect(boardSpan(5, 5)).toEqual([6.4, 8.6]);
    expect(BOARD_M.h * PX_PER_M).toBe(20);
  });

  it('writes the line small enough to fit inside the board', () => {
    const right = Math.max(...summaryPixels(boardSummary(todos)).map(([x]) => x));
    expect(right).toBeLessThan(BOARD_M.w * 16 - 4);
  });

  it('slants along the back wall: one pixel down for every two across', () => {
    expect(onWallSlope(0, 0)).toEqual([0, 0]);
    expect(onWallSlope(5, 2)).toEqual([5, 4]);
    expect(onWallSlope(6, 0)).toEqual([6, 3]);
  });
});
