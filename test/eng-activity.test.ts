import { describe, expect, it } from 'vitest';
import { EngActivity } from '../src/core/eng-activity';
import type { AgentEvent } from '../src/core/types';

const base = { sid: 's1', ts: 0 };
const bash = (id: string, label: string): AgentEvent => ({ ...base, t: 'tool_start', id, tool: 'Bash', kind: 'bash', label, lines: [] });
const end = (id: string, ok: boolean, denied = false): AgentEvent => ({ ...base, t: 'tool_end', id, ok, output: [], ...(denied ? { denied } : {}) });
const todos = (items: [string, 'pending' | 'in_progress' | 'completed'][]): AgentEvent => ({ ...base, t: 'todos', items: items.map(([text, status]) => ({ text, status })) });

describe('what Engineering remembers of the work', () => {
  it('keeps the last command at the terminal and how it ended', () => {
    const a = new EngActivity();
    a.apply(bash('1', '$ npm test'), 100);
    expect(a.command()).toEqual({ text: 'npm test', at: 100, ok: null, endedAt: null });
    a.apply(end('1', false), 900);
    expect(a.command()).toEqual({ text: 'npm test', at: 100, ok: false, endedAt: 900 });
  });

  it('ignores background commands at the terminal (they are servers, in the rack)', () => {
    const a = new EngActivity();
    a.apply({ ...bash('1', 'npm run dev'), background: true } as AgentEvent, 100);
    expect(a.command()).toBeNull();
  });

  it('notes when the API last failed', () => {
    const a = new EngActivity();
    expect(a.apiErrorAt()).toBeNull();
    a.apply({ ...base, t: 'api_error' }, 500);
    expect(a.apiErrorAt()).toBe(500);
  });

  it('remembers when each todo was ticked off, once', () => {
    const a = new EngActivity();
    a.apply(todos([['Write tests', 'in_progress'], ['Ship', 'pending']]), 10);
    a.apply(todos([['Write tests', 'completed'], ['Ship', 'in_progress']]), 20);
    a.apply(todos([['Write tests', 'completed'], ['Ship', 'in_progress']]), 30);
    expect(a.doneAt('s1', 'Write tests')).toBe(20);
    expect(a.doneAt('s1', 'Ship')).toBeNull();
  });

  it('counts real failures for the paper bin, not refusals, and empties it when the cleaner comes', () => {
    const a = new EngActivity();
    a.apply(bash('1', 'npm test'), 1);
    a.apply(end('1', false), 2);
    a.apply({ ...base, t: 'tool_start', id: '2', tool: 'Edit', kind: 'edit', label: 'a.ts', lines: [] }, 3);
    a.apply(end('2', false), 4);
    a.apply(bash('3', 'rm -rf /'), 5);
    a.apply(end('3', false, true), 6);
    expect(a.binPapers()).toBe(2);
    a.clean();
    expect(a.binPapers()).toBe(0);
  });
});
