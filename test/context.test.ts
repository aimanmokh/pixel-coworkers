import { describe, expect, it } from 'vitest';
import { parseLine } from '../src/core/parse';
import { contextLevel, contextText, Progress } from '../src/core/progress';

const line = (usage: object | undefined, extra: object = {}): string =>
  JSON.stringify({
    type: 'assistant',
    sessionId: 's1',
    timestamp: '2026-12-11T10:00:00.000Z',
    message: { content: [{ type: 'text', text: 'ok' }], ...(usage ? { usage } : {}), ...extra },
  });

describe('context usage', () => {
  it('reports the prompt size (input + cache) against a 200k window', () => {
    const evs = parseLine(line({ input_tokens: 10, cache_creation_input_tokens: 2000, cache_read_input_tokens: 48_000, output_tokens: 500 }));
    expect(evs).toContainEqual(expect.objectContaining({ t: 'context', sid: 's1', used: 50_010, limit: 200_000 }));
  });

  it('knows the 1M window once a prompt is bigger than 200k, or when the model says so', () => {
    const evs = parseLine(line({ input_tokens: 5, cache_read_input_tokens: 350_000 }));
    expect(evs).toContainEqual(expect.objectContaining({ t: 'context', used: 350_005, limit: 1_000_000, known: true }));
    const hinted = parseLine(line({ input_tokens: 5, cache_read_input_tokens: 50_000 }, { model: 'claude-sonnet-4-5[1m]' }));
    expect(hinted).toContainEqual(expect.objectContaining({ limit: 1_000_000, known: true }));
  });

  it('marks the 200k window as assumed when nothing proves it', () => {
    const evs = parseLine(line({ input_tokens: 5, cache_read_input_tokens: 50_000 }, { model: 'claude-opus-4-6' }));
    expect(evs).toContainEqual(expect.objectContaining({ limit: 200_000, known: false }));
  });

  it('says nothing without usage, or for subagent sidechains', () => {
    expect(parseLine(line(undefined)).some((e) => e.t === 'context')).toBe(false);
    expect(parseLine(line({ input_tokens: 0 })).some((e) => e.t === 'context')).toBe(false);
  });
});

describe('context per session', () => {
  const ev = (sid: string, used: number, limit = 200_000, known = true) => ({ t: 'context' as const, sid, ts: 0, used, limit, known });

  it('keeps the latest reading per session and forgets it with the session', () => {
    const p = new Progress();
    p.apply(ev('a', 20_000), 0);
    p.apply(ev('a', 150_000), 1);
    expect(p.contextOf('a')).toEqual({ used: 150_000, limit: 200_000, known: true, share: 0.75, level: 'warm' });
    expect(p.contextOf('b')).toBeNull();
    p.forget('a');
    expect(p.contextOf('a')).toBeNull();
  });

  it('remembers a 1M window once seen, so the bar never jumps back after compaction', () => {
    const p = new Progress();
    p.apply(ev('a', 300_000, 1_000_000), 0);
    p.apply(ev('a', 40_000, 200_000, false), 1);
    expect(p.contextOf('a')).toMatchObject({ limit: 1_000_000, known: true, share: 0.04 });
  });

  it('clears the reading when the context is compacted, until the next reply', () => {
    const p = new Progress();
    p.apply(ev('a', 180_000), 0);
    p.apply({ t: 'compact', sid: 'a', ts: 1 }, 1);
    expect(p.contextOf('a')).toBeNull();
  });

  it('grades how full the window is', () => {
    expect(contextLevel(0.3)).toBe('ok');
    expect(contextLevel(0.6)).toBe('warm');
    expect(contextLevel(0.9)).toBe('full');
  });

  it('labels tokens compactly', () => {
    expect(contextText({ used: 124_400, limit: 200_000, known: true, share: 0.622, level: 'warm' })).toBe('62% · 124k / 200k');
    expect(contextText({ used: 640_000, limit: 1_000_000, known: true, share: 0.64, level: 'warm' })).toBe('64% · 640k / 1M');
    expect(contextText({ used: 124_400, limit: 200_000, known: false, share: 0.622, level: 'warm' })).toBe('62% · 124k / 200k (assumed)');
  });
});
