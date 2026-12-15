import { afterEach, describe, expect, it } from 'vitest';
import type { AgentEvent } from '../src/core/types';
import { logLine } from '../src/web/panel';
import { hideBusProjects, shownSign } from '../src/web/street-signs';
import { DEFAULT_SIGN } from '../src/web/traffic';

const base = { sid: 's1', ts: 0 };
const SECRET = 'acme-payroll';
const EVENTS: readonly AgentEvent[] = [
  { ...base, t: 'session', project: SECRET, lastActive: 0 },
  { ...base, t: 'session', project: 'x', title: `Fix ${SECRET}`, lastActive: 0 },
  { ...base, t: 'prompt', text: SECRET },
  { ...base, t: 'say', text: SECRET },
  { ...base, t: 'tool_start', id: 't1', kind: 'edit', tool: 'Edit', label: `${SECRET}.ts` } as AgentEvent,
  { ...base, t: 'tool_start', id: 't2', kind: 'bash', tool: 'Bash', label: `psql ${SECRET}` } as AgentEvent,
  { ...base, t: 'tool_end', id: 't2', ok: false, output: [`no such database ${SECRET}`] } as AgentEvent,
];

describe('stream-safe mode', () => {
  afterEach(() => hideBusProjects(false));

  it.each(EVENTS.map((e) => [e.t, e] as const))('keeps project, file and command names out of the activity list (%s)', (_, e) => {
    expect(logLine(e, false, false)?.text).toContain(SECRET);
    const line = logLine(e, true, false);
    expect(line).not.toBeNull();
    expect(line!.text).not.toContain(SECRET);
  });

  it('takes the project off the bus, also one already on its way', () => {
    const bus = { sign: { text: 'ACME-PAYROLL', colour: '#ff0000' } };
    expect(shownSign(bus)?.text).toBe('ACME-PAYROLL');
    hideBusProjects(true);
    expect(shownSign(bus)).toBe(DEFAULT_SIGN);
    expect(shownSign({ sign: null })).toBeNull();
  });
});
