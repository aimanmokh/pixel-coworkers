import { shownStamp } from './shown-plan';

/**
 * Geometry that depends only on the drawn plan (wall runs, piers, window bays, the building's
 * bounds) is worked out once and reused every frame; it is dropped when the plan changes (the
 * live office is rebuilt, or the layout editor's draft moves).
 */

/** A zero-argument computation cached until the drawn plan changes. */
export function memoByPlan<T>(compute: () => T): () => T {
  let stamp = NaN;
  let value!: T;
  return () => {
    const now = shownStamp();
    if (now !== stamp) {
      value = compute();
      stamp = now;
    }
    return value;
  };
}

/** A tile-keyed (x, y) computation cached until the drawn plan changes. */
export function memoByPlanAt<T>(compute: (x: number, y: number) => T): (x: number, y: number) => T {
  let stamp = NaN;
  const seen = new Map<number, T>();
  return (x, y) => {
    const now = shownStamp();
    if (now !== stamp) {
      seen.clear();
      stamp = now;
    }
    const key = x * 4096 + y;
    if (seen.has(key)) return seen.get(key)!;
    const v = compute(x, y);
    seen.set(key, v);
    return v;
  };
}
