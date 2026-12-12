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

  it('assumes the 1M window once a prompt is bigger than 200k', () => {
    const evs = parseLine(line({ input_tokens: 5, cache_read_input_tokens: 350_000 }));
    expect(evs).toContainEqual(expect.objectContaining({ t: 'context', used: 350_005, limit: 1_000_000 }));
  });

  it('says nothing without usage, or for subagent sidechains', () => {
    expect(parseLine(line(undefined)).some((e) => e.t === 'context')).toBe(false);
    expect(parseLine(line({ input_tokens: 0 })).some((e) => e.t === 'context')).toBe(false);
  });
});

describe('context per session', () => {
  const ev = (sid: string, used: number, limit = 200_000) => ({ t: 'context' as const, sid, ts: 0, used, limit });

  it('keeps the latest reading per session and forgets it with the session', () => {
    const p = new Progress();
    p.apply(ev('a', 20_000), 0);
    p.apply(ev('a', 150_000), 1);
    expect(p.contextOf('a')).toEqual({ used: 150_000, limit: 200_000, share: 0.75, level: 'warm' });
    expect(p.contextOf('b')).toBeNull();
    p.forget('a');
    expect(p.contextOf('a')).toBeNull();
  });

  it('grades how full the window is', () => {
    expect(contextLevel(0.3)).toBe('ok');
    expect(contextLevel(0.6)).toBe('warm');
    expect(contextLevel(0.9)).toBe('full');
  });

  it('labels tokens compactly', () => {
    expect(contextText({ used: 124_400, limit: 200_000, share: 0.622, level: 'warm' })).toBe('62% · 124k / 200k');
    expect(contextText({ used: 640_000, limit: 1_000_000, share: 0.64, level: 'warm' })).toBe('64% · 640k / 1M');
  });
});
