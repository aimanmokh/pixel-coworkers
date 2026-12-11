import { describe, expect, it } from 'vitest';
import { History } from '../src/core/history';
import type { AgentEvent } from '../src/core/types';

const at = <T extends AgentEvent>(ev: T): T => ev;

describe('History', () => {
  it('records the whole conversation in order, with full text', () => {
    const h = new History();
    h.apply(at({ t: 'prompt', sid: 's', ts: 0, text: 'fix the cart' }), 1);
    h.apply(at({ t: 'say', sid: 's', ts: 0, text: 'Looking.\n\nFound it.' }), 2);
    expect(h.list('s').map((e) => [e.kind, e.body])).toEqual([
      ['you', 'fix the cart'],
      ['reply', 'Looking.\n\nFound it.'],
    ]);
  });

  it('pairs a tool call with its full output and status', () => {
    const h = new History();
    h.apply(at({ t: 'tool_start', sid: 's', ts: 0, id: 't1', tool: 'Bash', kind: 'bash', label: '$ npm test', lines: [], detail: '$ npm test' }), 1);
    expect(h.list('s')[0]).toMatchObject({ kind: 'tool', status: 'running', body: '$ npm test' });
    h.apply(at({ t: 'tool_end', sid: 's', ts: 0, id: 't1', ok: false, output: ['1 failed'], full: 'a\nb\n1 failed' }), 2);
    expect(h.list('s')[0]).toMatchObject({ status: 'fail', output: 'a\nb\n1 failed' });
  });

  it('marks refusals as denied', () => {
    const h = new History();
    h.apply(at({ t: 'tool_start', sid: 's', ts: 0, id: 't1', tool: 'Edit', kind: 'edit', label: 'a.ts', lines: [] }), 1);
    h.apply(at({ t: 'tool_end', sid: 's', ts: 0, id: 't1', ok: false, output: [], denied: true }), 2);
    expect(h.list('s')[0]?.status).toBe('denied');
  });

  it('shows hires on the lead and the brief on the hire', () => {
    const h = new History();
    h.apply(at({ t: 'subagent_start', sid: 'a1', ts: 0, parent: 's', label: 'Research pricing', role: 'Explore' }), 1);
    h.apply(at({ t: 'prompt', sid: 'a1', ts: 0, text: 'Find three ideas' }), 2);
    expect(h.list('s')[0]).toMatchObject({ kind: 'event', title: 'Hired Explore: Research pricing' });
    expect(h.list('a1').map((e) => e.kind)).toEqual(['event', 'you']);
  });

  it('records the content of thoughts, or says plainly when it was not saved', () => {
    const h = new History();
    h.apply(at({ t: 'thinking', sid: 's', ts: 0, text: 'Check total.ts first.', durationMs: 12_000 }), 1);
    h.apply(at({ t: 'thinking', sid: 's', ts: 0, durationMs: 3_000 }), 2);
    expect(h.list('s').map((e) => [e.kind, e.title, e.body])).toEqual([
      ['thought', 'Thought for 12s', 'Check total.ts first.'],
      ['thought', 'Thought for 3s', '(content not saved by Claude Code)'],
    ]);
  });

  it('collapses back-to-back thinking and notes the end of a turn', () => {
    const h = new History();
    h.apply(at({ t: 'thinking', sid: 's', ts: 0 }), 1);
    h.apply(at({ t: 'thinking', sid: 's', ts: 0 }), 2);
    h.apply(at({ t: 'turn_end', sid: 's', ts: 0 }), 3);
    expect(h.list('s').map((e) => e.title)).toEqual(['Thinking', 'Turn finished']);
  });

  it('keeps at most the latest entries per session and bumps a version on change', () => {
    const h = new History(5);
    for (let i = 0; i < 8; i++) h.apply(at({ t: 'say', sid: 's', ts: 0, text: `m${i}` }), i);
    expect(h.list('s').map((e) => e.body)).toEqual(['m3', 'm4', 'm5', 'm6', 'm7']);
    expect(h.version('s')).toBe(8);
  });

  it('forgets a session', () => {
    const h = new History();
    h.apply(at({ t: 'say', sid: 's', ts: 0, text: 'x' }), 1);
    h.forget('s');
    expect(h.list('s')).toEqual([]);
  });
});
