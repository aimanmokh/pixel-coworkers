import { describe, expect, it } from 'vitest';
import type { AgentEvent } from '../src/core/types';
import { failNote, logLine, logTime } from '../src/web/panel';

const base = { sid: 's1', ts: 0 };

describe('activity log lines', () => {
  it('shows what you typed in your own colour', () => {
    expect(logLine({ ...base, t: 'prompt', text: 'ship it' }, false, false)).toEqual({ tag: 'NOTE', text: 'ship it', tone: 'you' });
  });

  it("calls a helper's prompt the lead's brief, not a note from you", () => {
    expect(logLine({ ...base, t: 'prompt', text: 'Research angle: SEO' }, false, true)).toEqual({ tag: 'BRIEF', text: 'Research angle: SEO', tone: 'neutral' });
  });

  it('logs a hire once (the HIRE row), not again as an AGENT tool call', () => {
    const call: AgentEvent = { ...base, t: 'tool_start', id: 't', tool: 'Task', kind: 'agent', label: 'Launch timing', lines: [] };
    expect(logLine(call, false, false)).toBeNull();
  });

  it('puts the hire label first and the agent type after it, so truncation keeps the useful part', () => {
    const hire: AgentEvent = { ...base, t: 'subagent_start', parent: 'p', label: 'Launch timing', role: 'general-purpose' };
    expect(logLine(hire, false, true)?.text).toBe('Launch timing · general-purpose');
    expect(logLine(hire, true, true)?.text).toBe('… · general-purpose');
  });

  it('keeps other tool calls', () => {
    const read: AgentEvent = { ...base, t: 'tool_start', id: 't', tool: 'Read', kind: 'read', label: 'notes.md', lines: [] };
    expect(logLine(read, false, false)).toEqual({ tag: 'READ', text: 'notes.md', tone: 'read' });
  });
});

describe('log timestamps', () => {
  it('are a short 24-hour clock, so the text column keeps its room', () => {
    expect(logTime(new Date(2026, 0, 1, 22, 44, 56))).toBe('22:44');
    expect(logTime(new Date(2026, 0, 1, 9, 5, 0))).toBe('09:05');
  });
});

describe('activity log tones (round 2 colour review)', () => {
  const tool = (kind: string, tool: string): AgentEvent => ({ ...base, t: 'tool_start', id: 't', tool, kind, label: 'x', lines: [] }) as AgentEvent;

  it('colours work by what it is: writing green, reading blue, planning violet', () => {
    expect(logLine(tool('edit', 'Edit'), false, false)?.tone).toBe('work');
    expect(logLine(tool('bash', 'Bash'), false, false)?.tone).toBe('work');
    expect(logLine(tool('web', 'WebSearch'), false, false)?.tone).toBe('read');
    expect(logLine({ ...base, t: 'todos', items: [{ text: 'a', status: 'pending' }] }, false, false)?.tone).toBe('plan');
  });

  it('keeps red for failures only and amber for asks', () => {
    expect(logLine({ ...base, t: 'tool_end', id: 't', ok: false, output: ['boom'] } as AgentEvent, false, false)?.tone).toBe('bad');
    expect(logLine(tool('ask', 'AskUserQuestion'), false, false)?.tone).toBe('warn');
    expect(logLine({ ...base, t: 'compact' } as AgentEvent, false, false)?.tone).toBe('neutral');
  });

  it('shows an API error in red: it is a failure, and amber stays for needing you', () => {
    expect(logLine({ ...base, t: 'api_error' } as AgentEvent, false, false)).toMatchObject({ tag: 'ERR', tone: 'bad' });
  });
});

describe('roster status words (round 2: red only where something failed)', () => {
  it('says what failed when the row turns red, so "thinking" is never red on its own', () => {
    expect(failNote('thinking', 0)).toBe('thinking');
    expect(failNote('thinking', 1)).toBe('thinking · 1 failed');
    expect(failNote('writing code', 3)).toBe('writing code · 3 failed');
  });
});
