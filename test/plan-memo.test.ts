import { describe, expect, it } from 'vitest';
import { memoByPlan, memoByPlanAt } from '../src/web/plan-memo';
import { setPreviewPlan, shownPlan } from '../src/web/shown-plan';

describe('geometry cached per drawn plan', () => {
  it('computes once while the plan stands, again once it changes', () => {
    let runs = 0;
    const walls = memoByPlan(() => ({ n: ++runs }));
    expect(walls()).toBe(walls());
    expect(runs).toBe(1);
    setPreviewPlan(shownPlan());
    expect(walls().n).toBe(2);
    setPreviewPlan(null);
    expect(walls().n).toBe(3);
  });

  it('keeps one answer per cell, and drops them all when the plan changes', () => {
    let calls = 0;
    const lit = memoByPlanAt((x: number, y: number) => (calls++, x + y > 3));
    expect([lit(1, 2), lit(1, 2), lit(3, 2)]).toEqual([false, false, true]);
    expect(calls).toBe(2);
    setPreviewPlan(shownPlan());
    lit(1, 2);
    expect(calls).toBe(3);
    setPreviewPlan(null);
  });
});
