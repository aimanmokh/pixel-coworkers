import { describe, expect, it } from 'vitest';
import { guardFrame } from '../src/web/frame-guard';

describe('guardFrame (QA-01: one bad frame must not end the main loop)', () => {
  it('runs the update with the frame time', () => {
    const seen: number[] = [];
    const run = guardFrame((now) => seen.push(now), () => undefined);
    run(16);
    run(32);
    expect(seen).toEqual([16, 32]);
  });

  it('skips a frame that throws, reports it, and runs the next one', () => {
    const reports: unknown[] = [];
    let calls = 0;
    const run = guardFrame(() => {
      calls++;
      if (calls === 1) throw new TypeError('boom');
    }, (err) => reports.push(err));
    expect(() => run(0)).not.toThrow();
    run(16);
    expect(calls).toBe(2);
    expect(reports).toHaveLength(1);
    expect((reports[0] as Error).message).toBe('boom');
  });

  it('reports the same error once, not every frame', () => {
    const reports: unknown[] = [];
    const run = guardFrame(() => {
      throw new TypeError('stuck');
    }, (err) => reports.push(err));
    for (let i = 0; i < 100; i++) run(i * 16);
    expect(reports).toHaveLength(1);
  });

  it('reports a different error again', () => {
    const reports: unknown[] = [];
    let n = 0;
    const run = guardFrame(() => {
      throw new Error(n++ === 0 ? 'first' : 'second');
    }, (err) => reports.push(err));
    run(0);
    run(16);
    run(32);
    expect(reports.map((e) => (e as Error).message)).toEqual(['first', 'second']);
  });
});
