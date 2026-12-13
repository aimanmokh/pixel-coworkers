import { describe, expect, it } from 'vitest';
import { isClaudeProcess, isInteractive, parsePidRecord, readPidRecords, sessionFromArgs, terminalAncestor } from '../src/server/claude-procs';
import type { Proc } from '../src/server/proc-list';

const SID = '0f6c2a9e-4b1d-4c7e-9a2f-1234567890ab';
const OTHER = '11111111-2222-4333-8444-555555555555';
const proc = (pid: number, ppid: number, name: string, command = name): Proc => ({ pid, ppid, name, command });

describe('finding Claude Code processes', () => {
  it('knows the native binary on every platform', () => {
    expect(isClaudeProcess(proc(1, 0, 'claude.exe', 'C:\\npm\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe --resume x'))).toBe(true);
    expect(isClaudeProcess(proc(1, 0, 'claude', '/Users/a/.local/bin/claude'))).toBe(true);
    expect(isClaudeProcess(proc(1, 0, 'CLAUDE.EXE'))).toBe(true);
  });

  it('knows node or bun running the npm package', () => {
    expect(isClaudeProcess(proc(1, 0, 'node', 'node /usr/lib/node_modules/@anthropic-ai/claude-code/cli.js'))).toBe(true);
    expect(isClaudeProcess(proc(1, 0, 'node.exe', '"C:\\node\\node.exe" "C:\\npm\\node_modules\\@anthropic-ai\\claude-code\\cli.js" -r x'))).toBe(true);
    expect(isClaudeProcess(proc(1, 0, 'bun', 'bun /x/claude-code/cli.mjs'))).toBe(true);
  });

  it('ignores shells and helpers that only mention claude', () => {
    expect(isClaudeProcess(proc(1, 0, 'cmd.exe', 'cmd.exe /d /c C:\\npm\\claude.cmd'))).toBe(false);
    expect(isClaudeProcess(proc(1, 0, 'bash.exe', 'bash -c "printf . >> $__CLAUDE_MARK_PATH"'))).toBe(false);
    expect(isClaudeProcess(proc(1, 0, 'chrome-native-host.exe', 'C:\\Claude-NativeHost\\chrome-native-host.exe'))).toBe(false);
    expect(isClaudeProcess(proc(1, 0, 'node', 'node /home/a/claude-notes/index.js'))).toBe(false);
  });
});

describe('interactive sessions only', () => {
  it('accepts a plain or resumed session', () => {
    expect(isInteractive('claude')).toBe(true);
    expect(isInteractive(`claude --resume ${SID}`)).toBe(true);
  });

  it('rejects print mode and the stream-json SDK / chat-panel mode', () => {
    expect(isInteractive('claude -p "hi"')).toBe(false);
    expect(isInteractive('claude --print hi')).toBe(false);
    expect(isInteractive('claude.exe --output-format stream-json --verbose --input-format stream-json')).toBe(false);
    expect(isInteractive('claude --output-format=stream-json')).toBe(false);
  });
});

describe('the session id on the command line', () => {
  it('reads --resume, -r and --session-id, with or without =, quoted or not', () => {
    expect(sessionFromArgs(`claude --resume ${SID}`)).toBe(SID);
    expect(sessionFromArgs(`claude -r ${SID}`)).toBe(SID);
    expect(sessionFromArgs(`"C:\\x\\claude.exe" --session-id "${SID}"`)).toBe(SID);
    expect(sessionFromArgs(`claude --resume=${SID}`)).toBe(SID);
  });

  it('prefers --session-id, and ignores --resume when the session is forked', () => {
    expect(sessionFromArgs(`claude --resume ${OTHER} --session-id ${SID} --fork-session`)).toBe(SID);
    expect(sessionFromArgs(`claude --resume ${SID} --fork-session`)).toBeNull();
  });

  it('gives null without a valid id', () => {
    expect(sessionFromArgs('claude')).toBeNull();
    expect(sessionFromArgs('claude --resume')).toBeNull();
    expect(sessionFromArgs('claude --resume not-an-id')).toBeNull();
    expect(sessionFromArgs('claude --continue')).toBeNull();
  });
});

describe('walking up to a terminal', () => {
  const procs = new Map([proc(100, 1, 'Code.exe'), proc(200, 100, 'pwsh.exe'), proc(300, 200, 'cmd.exe'), proc(400, 300, 'claude.exe'), proc(500, 1, 'claude.exe')].map((p) => [p.pid, p]));

  it('finds the terminal shell above a claude process', () => {
    expect(terminalAncestor(400, procs, new Set([200]))).toBe(200);
  });

  it('counts the process itself (Pixel Coworkers runs claude as the terminal process)', () => {
    expect(terminalAncestor(400, procs, new Set([400]))).toBe(400);
  });

  it('gives null when no terminal is above it', () => {
    expect(terminalAncestor(500, procs, new Set([200]))).toBeNull();
    expect(terminalAncestor(999, procs, new Set([200]))).toBeNull();
  });

  it('stops on a parent loop', () => {
    const loop = new Map([proc(1, 2, 'a'), proc(2, 1, 'b')].map((p) => [p.pid, p]));
    expect(terminalAncestor(1, loop, new Set([7]))).toBeNull();
  });
});

describe('Claude Code pid files (~/.claude/sessions/<pid>.json)', () => {
  const record = (over: Record<string, unknown> = {}): string => JSON.stringify({ pid: 812, sessionId: SID, cwd: 'C:\\work\\app', kind: 'interactive', ...over });

  it('reads the session id and folder of an interactive session', () => {
    expect(parsePidRecord(record(), 812)).toEqual({ pid: 812, sid: SID, cwd: 'C:\\work\\app' });
  });

  it('rejects a file whose pid does not match its name, a bad id, or a non-interactive kind', () => {
    expect(parsePidRecord(record(), 813)).toBeNull();
    expect(parsePidRecord(record({ sessionId: '../../x' }), 812)).toBeNull();
    expect(parsePidRecord(record({ kind: 'print' }), 812)).toBeNull();
    expect(parsePidRecord('not json', 812)).toBeNull();
    expect(parsePidRecord('[1]', 812)).toBeNull();
  });

  it('drops an unsafe folder but keeps the session', () => {
    expect(parsePidRecord(record({ cwd: 'relative/x' }), 812)).toEqual({ pid: 812, sid: SID, cwd: null });
    expect(parsePidRecord(record({ cwd: 42 }), 812)).toEqual({ pid: 812, sid: SID, cwd: null });
  });

  it('reads only the files for the given pids, skipping missing ones', async () => {
    const asked: string[] = [];
    const read = async (path: string): Promise<string> => {
      asked.push(path);
      if (path.endsWith('812.json')) return record();
      throw new Error('ENOENT');
    };
    const found = await readPidRecords('/home/a/.claude/sessions', [812, 900], read);
    expect([...found.keys()]).toEqual([812]);
    expect(asked.map((p) => p.replace(/\\/g, '/'))).toEqual(['/home/a/.claude/sessions/812.json', '/home/a/.claude/sessions/900.json']);
  });
});
