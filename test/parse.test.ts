import { describe, expect, it } from 'vitest';
import { parseLine } from '../src/core/parse';

const base = { sessionId: 's1', timestamp: '2026-12-11T10:00:00.000Z', cwd: '/w/shop' };
const line = (o: object): string => JSON.stringify({ ...base, ...o });
const assistant = (block: object, extra: object = {}): string =>
  line({ type: 'assistant', message: { content: [block], ...extra } });

describe('parseLine', () => {
  it('ignores garbage, attachments and sidechain lines', () => {
    expect(parseLine('{not json')).toEqual([]);
    expect(parseLine(line({ type: 'attachment', attachment: { type: 'hook_success' } }))).toEqual([]);
    expect(parseLine(line({ type: 'user', isSidechain: true, message: { content: 'hi' } }))).toEqual([]);
  });

  it('parses a human prompt and skips meta/command lines', () => {
    const [ev] = parseLine(line({ type: 'user', message: { content: 'fix the login bug' } }));
    expect(ev).toMatchObject({ t: 'prompt', sid: 's1', text: 'fix the login bug' });
    expect(parseLine(line({ type: 'user', isMeta: true, message: { content: 'x' } }))).toEqual([]);
    expect(parseLine(line({ type: 'user', message: { content: '<system-reminder>x</system-reminder>' } }))).toEqual([]);
  });

  it('parses interrupts', () => {
    const [ev] = parseLine(line({ type: 'user', message: { content: '[Request interrupted by user]' } }));
    expect(ev?.t).toBe('interrupt');
  });

  it('parses thinking, text and end of turn', () => {
    expect(parseLine(assistant({ type: 'thinking', thinking: '' }))[0]?.t).toBe('thinking');
    const evs = parseLine(assistant({ type: 'text', text: 'All done.' }, { stop_reason: 'end_turn' }));
    expect(evs.map((e) => e.t)).toEqual(['say', 'turn_end']);
  });

  it('maps tools to kinds and labels', () => {
    const read = parseLine(assistant({ type: 'tool_use', id: 't1', name: 'Read', input: { file_path: '/w/shop/src/cart.ts' } }));
    expect(read[0]).toMatchObject({ t: 'tool_start', id: 't1', kind: 'read', label: 'cart.ts' });

    const bash = parseLine(assistant({ type: 'tool_use', id: 't2', name: 'Bash', input: { command: 'npm test' } }));
    expect(bash[0]).toMatchObject({ kind: 'bash', label: '$ npm test' });

    const mcp = parseLine(assistant({ type: 'tool_use', id: 't3', name: 'mcp__figma__get_screenshot', input: {} }));
    expect(mcp[0]).toMatchObject({ kind: 'design', label: 'figma › get screenshot' });
  });

  it('builds a trimmed diff for Edit', () => {
    const [ev] = parseLine(
      assistant({
        type: 'tool_use',
        id: 't4',
        name: 'Edit',
        input: { file_path: 'a.ts', old_string: 'keep\nold line\nkeep2', new_string: 'keep\nnew line\nkeep2' },
      }),
    );
    expect(ev?.t === 'tool_start' && ev.lines).toEqual([
      { sign: '-', text: 'old line' },
      { sign: '+', text: 'new line' },
    ]);
  });

  it('hides content of secret files', () => {
    const [ev] = parseLine(
      assistant({ type: 'tool_use', id: 't5', name: 'Write', input: { file_path: '.env', content: 'A=1\nB=2' } }),
    );
    expect(ev?.t === 'tool_start' && ev.lines).toEqual([{ sign: ' ', text: '[hidden: secret file]' }]);
  });

  it('redacts secrets in commands', () => {
    const [ev] = parseLine(
      assistant({ type: 'tool_use', id: 't6', name: 'Bash', input: { command: 'curl -H "Authorization: Bearer abcdefghijklmnop1234" x' } }),
    );
    expect(ev?.t === 'tool_start' && ev.label).toContain('[token]');
  });

  it('parses tool results with success, failure and output tail', () => {
    const evs = parseLine(
      line({
        type: 'user',
        message: {
          content: [
            { type: 'tool_result', tool_use_id: 't2', content: 'a\nb\nc\nd\ne\n', is_error: true },
            { type: 'tool_result', tool_use_id: 't1', content: [{ type: 'text', text: 'ok' }] },
          ],
        },
      }),
    );
    expect(evs[0]).toMatchObject({ t: 'tool_end', id: 't2', ok: false, output: ['b', 'c', 'd', 'e'] });
    expect(evs[1]).toMatchObject({ t: 'tool_end', id: 't1', ok: true });
  });

  it('parses compaction and api errors', () => {
    expect(parseLine(line({ type: 'system', subtype: 'compact_boundary' }))[0]?.t).toBe('compact');
    expect(parseLine(line({ type: 'system', subtype: 'api_error' }))[0]?.t).toBe('api_error');
    expect(parseLine(line({ type: 'assistant', isApiErrorMessage: true, message: { content: [] } }))[0]?.t).toBe('api_error');
  });

  it('reads subagent lines only when asked, keyed by agent id', () => {
    const side = line({ type: 'user', isSidechain: true, agentId: 'ag7', message: { content: 'Draft pricing copy' } });
    expect(parseLine(side)).toEqual([]);
    expect(parseLine(side, { sidechain: true })[0]).toMatchObject({ t: 'prompt', sid: 'ag7', text: 'Draft pricing copy' });
  });

  it('captures who SendMessage is addressed to', () => {
    const [ev] = parseLine(
      assistant({ type: 'tool_use', id: 'm1', name: 'SendMessage', input: { to: 'ag7', summary: 'use MYR prices', message: 'long' } }),
    );
    expect(ev).toMatchObject({ t: 'tool_start', kind: 'agent', label: 'use MYR prices', target: 'ag7' });
  });

  it('emits the todo list with statuses for TodoWrite', () => {
    const evs = parseLine(
      assistant({
        type: 'tool_use',
        id: 'td',
        name: 'TodoWrite',
        input: {
          todos: [
            { content: 'Find bug', status: 'completed' },
            { content: 'Fix it', status: 'in_progress' },
            { content: 'Ship', status: 'pending' },
          ],
        },
      }),
    );
    expect(evs.map((e) => e.t)).toEqual(['tool_start', 'todos']);
    expect(evs[1]).toMatchObject({
      items: [
        { text: 'Find bug', status: 'completed' },
        { text: 'Fix it', status: 'in_progress' },
        { text: 'Ship', status: 'pending' },
      ],
    });
  });

  it('hides the output of a tool that read a secret file', () => {
    const secretIds = new Set<string>();
    parseLine(assistant({ type: 'tool_use', id: 'r1', name: 'Read', input: { file_path: '/app/.env' } }), { secretIds });
    parseLine(assistant({ type: 'tool_use', id: 'b1', name: 'Bash', input: { command: 'cat ~/.ssh/id_rsa' } }), { secretIds });
    const result = (id: string): string =>
      line({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: 'FOO_KEY=abc123xyz' }] } });
    expect(parseLine(result('r1'), { secretIds })[0]).toMatchObject({ output: ['[hidden: secret file]'] });
    expect(parseLine(result('b1'), { secretIds })[0]).toMatchObject({ output: ['[hidden: secret file]'] });
  });

  it('masks env-style assignments and multi-line private keys in output', () => {
    const pem = '-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAA\nQyNTUxOQAAACD\n-----END OPENSSH PRIVATE KEY-----';
    const evs = parseLine(
      line({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'x', content: `STRIPE_KEY=abc123xyz\n${pem}` }] } }),
    );
    const out = evs[0]?.t === 'tool_end' ? evs[0].output.join('\n') : '';
    expect(out).not.toContain('abc123xyz');
    expect(out).not.toContain('b3BlbnNzaC1rZXktdjEAAAAA');
  });

  it('survives absurdly long lines quickly', () => {
    const huge = 'a.'.repeat(400_000);
    const t0 = Date.now();
    parseLine(assistant({ type: 'tool_use', id: 'z', name: 'Bash', input: { command: huge } }));
    expect(Date.now() - t0).toBeLessThan(500);
  });

  it('marks a result the user refused as denied, not failed', () => {
    const [ev] = parseLine(
      line({
        type: 'user',
        toolDenialKind: 'user-rejected',
        message: { content: [{ type: 'tool_result', tool_use_id: 't9', content: 'The user rejected this', is_error: true }] },
      }),
    );
    expect(ev).toMatchObject({ t: 'tool_end', id: 't9', ok: false, denied: true });
  });

  it.each(['max_tokens', 'stop_sequence', 'refusal'])('ends the turn on stop_reason %s too', (reason) => {
    const evs = parseLine(assistant({ type: 'text', text: 'partial' }, { stop_reason: reason }));
    expect(evs.map((e) => e.t)).toEqual(['say', 'turn_end']);
  });

  it('reads the session title line', () => {
    const [ev] = parseLine(JSON.stringify({ type: 'ai-title', aiTitle: 'Fix the checkout bug', sessionId: 's1' }));
    expect(ev).toMatchObject({ t: 'title', sid: 's1', title: 'Fix the checkout bug' });
  });

  it('keeps the human text when IDE context blocks come first', () => {
    const [ev] = parseLine(
      line({
        type: 'user',
        origin: { kind: 'human' },
        message: {
          content: [
            { type: 'text', text: '<ide_opened_file>The user opened readme</ide_opened_file>' },
            { type: 'text', text: '<browser_instruction>long rules</browser_instruction>tengok' },
          ],
        },
      }),
    );
    expect(ev).toMatchObject({ t: 'prompt', text: 'tengok' });
  });

  it('reads messages typed while the agent was busy (queued commands)', () => {
    const str = line({ type: 'attachment', attachment: { type: 'queued_command', prompt: 'make sure all scenarios', origin: { kind: 'human' } } });
    expect(parseLine(str)[0]).toMatchObject({ t: 'prompt', text: 'make sure all scenarios' });
    const list = line({
      type: 'attachment',
      attachment: { type: 'queued_command', humanTurn: true, prompt: [{ type: 'text', text: 'also add progress' }] },
    });
    expect(parseLine(list)[0]).toMatchObject({ t: 'prompt', text: 'also add progress' });
    const meta = line({ type: 'attachment', attachment: { type: 'queued_command', isMeta: true, prompt: 'x' } });
    const notif = line({ type: 'attachment', attachment: { type: 'queued_command', prompt: 'done', origin: { kind: 'task-notification' } } });
    expect([...parseLine(meta), ...parseLine(notif)]).toEqual([]);
  });

  it('keeps long replies (with paragraphs) for the full reply view', () => {
    const body = `Fixed it.\n\n\n\nDetails:\n${'the cart total now applies coupons first. '.repeat(40)}`;
    const [ev] = parseLine(assistant({ type: 'text', text: body }));
    const text = ev?.t === 'say' ? ev.text : '';
    expect(text.length).toBeGreaterThan(1500);
    expect(text).toContain('Fixed it.\n\nDetails:');
  });

  it('keeps full bash commands and full outputs for the session view', () => {
    const cmd = `npm run build && ${'echo step && '.repeat(20)}echo done`;
    const [start] = parseLine(assistant({ type: 'tool_use', id: 'f1', name: 'Bash', input: { command: cmd } }));
    expect(start?.t === 'tool_start' && start.detail).toBe(`$ ${cmd}`);
    const output = Array.from({ length: 200 }, (_, i) => `line ${i}`).join('\n');
    const [end] = parseLine(line({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'f1', content: output }] } }));
    expect(end?.t === 'tool_end' && end.full?.split('\n').length).toBe(200);
    expect(end?.t === 'tool_end' && end.output).toHaveLength(4);
  });

  it('keeps the whole diff of an edit in the detail', () => {
    const oldS = Array.from({ length: 30 }, (_, i) => `old ${i}`).join('\n');
    const newS = Array.from({ length: 30 }, (_, i) => `new ${i}`).join('\n');
    const [ev] = parseLine(assistant({ type: 'tool_use', id: 'e1', name: 'Edit', input: { file_path: '/w/a.ts', old_string: oldS, new_string: newS } }));
    const detail = ev?.t === 'tool_start' ? (ev.detail ?? '') : '';
    expect(detail).toContain('- old 29');
    expect(detail).toContain('+ new 29');
  });

  it('never puts secret file contents in details or full output', () => {
    const secretIds = new Set<string>();
    const [ev] = parseLine(assistant({ type: 'tool_use', id: 's1', name: 'Write', input: { file_path: '.env', content: 'A=1' } }), { secretIds });
    expect(ev?.t === 'tool_start' && ev.detail).toBe('.env\n[hidden: secret file]');
    const [end] = parseLine(line({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 's1', content: 'A=1' }] } }), { secretIds });
    expect(end?.t === 'tool_end' && end.full).toBe('[hidden: secret file]');
  });

  it('keeps thinking text and how long it took, when Claude Code saved them', () => {
    const rec = line({
      type: 'assistant',
      thinkingDurationMs: 12_400,
      message: { content: [{ type: 'thinking', thinking: 'The coupon is applied after tax. Check total.ts first.' }] },
    });
    expect(parseLine(rec)[0]).toMatchObject({
      t: 'thinking',
      text: 'The coupon is applied after tax. Check total.ts first.',
      durationMs: 12_400,
    });
    expect(parseLine(assistant({ type: 'thinking', thinking: '' }))[0]).toEqual({ t: 'thinking', sid: 's1', ts: expect.any(Number) });
  });

  it('turns background-task notifications and agent messages into notices', () => {
    const notif = line({ type: 'user', origin: { kind: 'task-notification' }, message: { content: '<task-notification><summary>Agent "Research" finished</summary></task-notification>' } });
    expect(parseLine(notif)[0]).toMatchObject({ t: 'notice', kind: 'task', text: 'Agent "Research" finished' });
    const peer = line({ type: 'user', origin: { kind: 'peer' }, message: { content: 'Report: three ideas ready' } });
    expect(parseLine(peer)[0]).toMatchObject({ t: 'notice', kind: 'peer', text: 'Report: three ideas ready' });
  });

  it('keeps teammate messages even when they are flagged isMeta', () => {
    const peer = line({ type: 'user', isMeta: true, origin: { kind: 'peer' }, message: { content: 'Draft is ready for review' } });
    expect(parseLine(peer)[0]).toMatchObject({ t: 'notice', kind: 'peer', text: 'Draft is ready for review' });
  });

  it.each([
    ['mcp__claude-in-chrome__navigate', { url: 'https://example.com/pricing', tabId: 1 }, 'example.com › open /pricing'],
    ['mcp__claude-in-chrome__computer', { action: 'left_click', coordinate: [1, 2] }, 'browser › left click'],
    ['mcp__claude-in-chrome__find', { query: 'login button' }, 'browser › find "login button"'],
    ['mcp__claude-in-chrome__javascript_tool', { text: 'document.title' }, 'browser › run script'],
    ['Artifact', { title: 'Q3 report' }, 'publish › Q3 report'],
    ['SubagentHandback', {}, 'hand back report'],
    ['TaskCreate', { subject: 'Ship v1' }, 'task › Ship v1'],
    ['Monitor', { description: 'watch dev server' }, 'watch dev server'],
  ])('labels %s richly', (name, input, label) => {
    const [ev] = parseLine(assistant({ type: 'tool_use', id: 'x', name, input }));
    expect(ev).toMatchObject({ label });
  });

  it('classifies Figma tools by their verb even behind a UUID server name', () => {
    const [ev] = parseLine(assistant({ type: 'tool_use', id: 'f', name: 'mcp__02a4f95d-1111__use_figma', input: {} }));
    expect(ev).toMatchObject({ kind: 'design', label: 'figma › use figma' });
  });

  it('treats SubagentHandback as the final report that ends the turn', () => {
    const evs = parseLine(assistant({ type: 'tool_use', id: 'h1', name: 'SubagentHandback', input: { message: 'Three ideas, best first.' } }));
    expect(evs.map((e) => e.t)).toEqual(['tool_start', 'say', 'turn_end']);
    expect(evs[1]).toMatchObject({ t: 'say', text: 'Three ideas, best first.' });
  });

  it('records slash commands as notices', () => {
    const cmd = line({ type: 'user', message: { content: '<command-name>/clear</command-name><command-args></command-args>' } });
    expect(parseLine(cmd)[0]).toMatchObject({ t: 'notice', kind: 'command', text: '/clear' });
  });

  it('mentions attached images in the prompt', () => {
    const [ev] = parseLine(
      line({ type: 'user', origin: { kind: 'human' }, message: { content: [{ type: 'image', source: {} }, { type: 'text', text: 'tengok' }] } }),
    );
    expect(ev).toMatchObject({ t: 'prompt', text: '[📷 image] tengok' });
  });

  it.each([
    ['mcp__claude-in-chrome__navigate', 'browser'],
    ['mcp__Claude_Browser__preview_start', 'browser'],
    ['Artifact', 'publish'],
    ['mcp__claude-artifacts__publish_files', 'publish'],
    ['mcp__02a4f95d-1111__use_figma', 'design'],
    ['mcp__claude_ai_Canva__generate-design', 'design'],
    ['mcp__claude_ai_Gmail__send', 'mcp'],
  ])('sends %s to the %s station', (name, kind) => {
    const [ev] = parseLine(assistant({ type: 'tool_use', id: 'k', name, input: {} }));
    expect(ev).toMatchObject({ kind });
  });

  it('flags background commands (dev servers)', () => {
    const [ev] = parseLine(assistant({ type: 'tool_use', id: 'bg', name: 'Bash', input: { command: 'npm run dev', run_in_background: true } }));
    expect(ev).toMatchObject({ kind: 'bash', background: true });
  });
});
