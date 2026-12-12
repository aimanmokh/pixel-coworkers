import { describe, expect, it } from 'vitest';
import { AwayLog } from '../src/core/away';
import type { AgentEvent } from '../src/core/types';

const ev = (e: Partial<AgentEvent> & { t: AgentEvent['t'] }): AgentEvent => ({ sid: 'a', ts: 0, ...e }) as AgentEvent;

describe('what happened while you were away', () => {
  it('records nothing until you leave, then sums up the work', () => {
    const log = new AwayLog();
    log.record(ev({ t: 'turn_end' }), false);
    log.leave(1000);
    log.record(ev({ t: 'tool_start', id: '1', tool: 'Edit', kind: 'edit', label: 'cart.ts', lines: [] }), false);
    log.record(ev({ t: 'tool_start', id: '2', tool: 'Edit', kind: 'edit', label: 'cart.ts', lines: [] }), false);
    log.record(ev({ t: 'tool_start', id: '3', tool: 'Write', kind: 'edit', label: 'total.ts', lines: [] }), false);
    log.record(ev({ t: 'tool_start', id: '4', tool: 'Bash', kind: 'bash', label: 'npm test', lines: [] }), false);
    log.record(ev({ t: 'tool_end', id: '4', ok: false, output: [] }), false);
    log.record(ev({ t: 'subagent_start', parent: 'a', label: 'Pricing', role: 'Explore' }), true);
    log.record(ev({ t: 'turn_end' }), false);
    log.record(ev({ t: 'turn_end', sid: 'sub' }), true);
    log.record(ev({ t: 'waiting', reason: 'permission' }), false);
    const s = log.summary(1000 + 5 * 60_000);
    expect(s).toMatchObject({ awayMs: 5 * 60_000, turns: 1, files: ['cart.ts', 'total.ts'], commands: 1, failures: 1, hires: 1, questions: 1 });
  });

  it('says nothing for a short glance away or when nothing happened', () => {
    const log = new AwayLog();
    log.leave(0);
    log.record(ev({ t: 'turn_end' }), false);
    expect(log.summary(20_000)).toBeNull();
    const quiet = new AwayLog();
    quiet.leave(0);
    expect(quiet.summary(10 * 60_000)).toBeNull();
  });

  it('does not count a denied call as a failure', () => {
    const log = new AwayLog();
    log.leave(0);
    log.record(ev({ t: 'tool_end', id: '9', ok: false, denied: true, output: [] }), false);
    log.record(ev({ t: 'turn_end' }), false);
    expect(log.summary(120_000)?.failures).toBe(0);
  });
});
