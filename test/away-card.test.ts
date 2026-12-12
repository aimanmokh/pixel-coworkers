import { describe, expect, it } from 'vitest';
import { awayLines } from '../src/web/away-card';

const summary = { awayMs: 600_000, questions: 1, turns: 2, files: ['a.ts', 'b.ts'], commands: 3, failures: 1, hires: 1 };

describe('away card lines', () => {
  it('lists what happened, with file names', () => {
    expect(awayLines(summary, false)).toEqual(['⚠ 1 agent needs you', '2 turns finished', '2 files edited: a.ts, b.ts', '3 commands run, 1 failure', '1 agent hired']);
  });
  it('drops file names in stream-safe mode', () => {
    expect(awayLines(summary, true)).toContain('2 files edited');
  });
});
