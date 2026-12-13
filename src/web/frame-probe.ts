/**
 * Per-pass frame timing for the debug view (Shift+D) and `?perf`: wraps a draw pass, adds its
 * cost to a running average over the last second. Off, a pass costs one boolean test.
 */

const WINDOW_MS = 1000;

interface Pass {
  total: number;
  calls: number;
  mean: number;
}

const passes = new Map<string, Pass>();
let enabled = typeof location !== 'undefined' && /[?&]perf\b/.test(location.search);
let windowStart = 0;

export function setProbing(on: boolean): void {
  enabled = on || (typeof location !== 'undefined' && /[?&]perf\b/.test(location.search));
}

/** Run `fn`, charging its time to `name` while probing. */
export function timed<T>(name: string, fn: () => T): T {
  if (!enabled) return fn();
  const t0 = performance.now();
  try {
    return fn();
  } finally {
    const p = passes.get(name) ?? { total: 0, calls: 0, mean: 0 };
    p.total += performance.now() - t0;
    p.calls += 1;
    passes.set(name, p);
  }
}

/** Fold the window's totals into per-frame means once a second. */
function roll(now: number): void {
  if (now - windowStart < WINDOW_MS) return;
  windowStart = now;
  for (const p of passes.values()) {
    p.mean = p.calls > 0 ? p.total / p.calls : 0;
    p.total = 0;
    p.calls = 0;
  }
}

/** Lines for the debug view: each pass's mean ms per call over the last second, slowest first. */
export function probeReport(now: number): string {
  if (!enabled) return '';
  roll(now);
  const rows = [...passes.entries()].sort((a, b) => b[1].mean - a[1].mean).map(([k, p]) => `${k.padEnd(14)} ${p.mean.toFixed(2)} ms`);
  return ['draw passes (mean per frame)', ...rows].join('\n');
}
