import { describe, expect, it } from 'vitest';
import { CodeBoard } from '../src/core/codeboard';
import type { AgentEvent, DiffLine, ToolKind } from '../src/core/types';

type Start = Extract<AgentEvent, { t: 'tool_start' }>;
const start = (id: string, tool: string, kind: ToolKind, label: string, lines: DiffLine[] = [], extra: Partial<Start> = {}): Start => ({
  t: 'tool_start', sid: 's', ts: 0, id, tool, kind, label, lines, ...extra,
});
const end = (id: string, ok: boolean): AgentEvent => ({ t: 'tool_end', sid: 's', ts: 0, id, ok, output: [] });

describe('CodeBoard', () => {
  it('lights amber while a build or test runs, then green or red', () => {
    const b = new CodeBoard();
    expect(b.build().state).toBe('none');
    b.apply(start('t', 'Bash', 'bash', '$ npm test'), 1);
    expect(b.build()).toMatchObject({ state: 'running', label: 'npm test' });
    b.apply(end('t', false), 2);
    expect(b.build().state).toBe('fail');
    b.apply(start('u', 'Bash', 'bash', '$ npx tsc --noEmit'), 3);
    b.apply(end('u', true), 4);
    expect(b.build()).toMatchObject({ state: 'pass', label: 'npx tsc --noEmit' });
  });

  it('ignores ordinary commands', () => {
    const b = new CodeBoard();
    b.apply(start('l', 'Bash', 'bash', '$ ls -la'), 1);
    b.apply(end('l', false), 2);
    expect(b.build().state).toBe('none');
  });

  it('pins files that were read or edited, with line counts, latest first', () => {
    const b = new CodeBoard();
    b.apply(start('r', 'Read', 'read', 'cart.ts'), 1);
    b.apply(start('e', 'Edit', 'edit', 'total.ts', [{ sign: '-', text: 'a' }, { sign: '+', text: 'b' }, { sign: '+', text: 'c' }]), 2);
    b.apply(start('g', 'Grep', 'read', 'grep "x"'), 3);
    expect(b.files(5)).toEqual([
      { name: 'total.ts', reads: 0, edits: 1, added: 2, removed: 1 },
      { name: 'cart.ts', reads: 1, edits: 0, added: 0, removed: 0 },
    ]);
  });

  it('counts dev servers started in the background until they are stopped', () => {
    const b = new CodeBoard();
    b.apply(start('d', 'Bash', 'bash', '$ npm run dev', [], { background: true }), 1);
    b.apply(start('w', 'Bash', 'bash', '$ npm run watch', [], { background: true }), 2);
    expect(b.serversUp()).toBe(2);
    b.apply(start('k', 'TaskStop', 'bash', 'stop background task'), 3);
    expect(b.serversUp()).toBe(1);
  });
});
