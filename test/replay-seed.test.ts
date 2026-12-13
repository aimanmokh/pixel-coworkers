import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { busiestAt, catchUp } from '../src/server/replay-seed';
import type { AgentEvent } from '../src/core/types';
import { ReplaySource } from '../src/server/sources';

const start = (sid: string, ts: number): AgentEvent => ({ t: 'subagent_start', sid, ts, parent: 'lead', label: 'x', role: 'agent' });
const end = (sid: string, ts: number): AgentEvent => ({ t: 'turn_end', sid, ts });
const say = (sid: string, ts: number): AgentEvent => ({ t: 'say', sid, ts, text: 'hi' });

describe('the demo starts at a busy moment (PPL-14)', () => {
  it('picks the point where the most helpers are in the office', () => {
    const evs = [start('a', 1), start('b', 2), start('c', 3), end('a', 4), end('b', 5), end('c', 6)];
    expect(busiestAt(evs)).toBe(3);
  });

  it('never skips past the first question to you', () => {
    const ask: AgentEvent = { t: 'tool_start', sid: 'lead', ts: 3, id: 'q', tool: 'AskUserQuestion', kind: 'ask', label: 'USD or MYR?', lines: [] };
    const evs = [start('a', 1), ask, start('b', 4), start('c', 5)];
    expect(busiestAt(evs)).toBe(1);
  });

  it('starts at the beginning when nothing ever gets busy', () => {
    expect(busiestAt([say('lead', 1), say('lead', 2)])).toBe(0);
  });

  it('keeps the most recent events for a late joiner, without the hires already listed', () => {
    const evs = Array.from({ length: 10 }, (_, i) => say('lead', i));
    expect(catchUp([start('a', 0), ...evs], 4)).toEqual(evs.slice(-4));
  });
});

describe('the replayed demo', () => {
  it('a late joiner meets helpers at work and their recent events', async () => {
    const src = new ReplaySource('fixtures/demo.jsonl', 1);
    const seen: AgentEvent[] = [];
    src.start((e) => void seen.push(e));
    await new Promise((r) => setTimeout(r, 200));
    src.stop();
    const hello = src.sessions();
    expect(hello.filter((e) => e.t === 'subagent_start').length).toBeGreaterThanOrEqual(3);
    expect(hello.some((e) => e.t === 'tool_start' || e.t === 'say' || e.t === 'thinking')).toBe(true);
    expect(readFileSync('fixtures/demo.jsonl', 'utf8').length).toBeGreaterThan(0);
  });
});
