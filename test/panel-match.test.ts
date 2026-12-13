import { describe, expect, it } from 'vitest';
import { parsePidRecord, type PidRecord } from '../src/server/claude-procs';
import { classifySession, panelMatch, windowPanels } from '../src/server/panel-match';
import type { Proc } from '../src/server/proc-list';

const A = '0f6c2a9e-4b1d-4c7e-9a2f-1234567890ab';
const B = '11111111-2222-4333-8444-555555555555';
const C = '22222222-3333-4444-8555-666666666666';
const HOST = 500;
const proc = (pid: number, ppid: number, name: string, command = name): Proc => ({ pid, ppid, name, command });
const panelCmd = 'claude.exe --output-format stream-json --verbose --input-format stream-json';
const rec = (pid: number, sid: string, entrypoint?: string): PidRecord => ({ pid, sid, cwd: null, ...(entrypoint ? { entrypoint } : {}) });

describe('the entrypoint in a pid file', () => {
  const raw = (over: Record<string, unknown> = {}): string => JSON.stringify({ pid: 812, sessionId: A, cwd: 'C:\\app', kind: 'interactive', ...over });

  it('keeps a plain entrypoint name', () => {
    expect(parsePidRecord(raw({ entrypoint: 'claude-vscode' }), 812)).toEqual({ pid: 812, sid: A, cwd: 'C:\\app', entrypoint: 'claude-vscode' });
    expect(parsePidRecord(raw({ entrypoint: 'cli' }), 812)?.entrypoint).toBe('cli');
  });

  it('drops a missing, odd or oversized entrypoint but keeps the session', () => {
    expect(parsePidRecord(raw(), 812)?.entrypoint).toBeUndefined();
    expect(parsePidRecord(raw({ entrypoint: 7 }), 812)?.entrypoint).toBeUndefined();
    expect(parsePidRecord(raw({ entrypoint: 'a b;rm' }), 812)?.entrypoint).toBeUndefined();
    expect(parsePidRecord(raw({ entrypoint: 'x'.repeat(41) }), 812)?.entrypoint).toBeUndefined();
    expect(parsePidRecord(raw({ entrypoint: 'a b' }), 812)?.sid).toBe(A);
  });
});

describe('classifying a session from pid records', () => {
  it('is a panel session when Claude Code names the chat panel as its entrypoint', () => {
    expect(classifySession(A, [rec(1, A, 'claude-vscode')])).toBe('panel');
  });

  it('is a terminal session for any other entrypoint, or none at all', () => {
    expect(classifySession(A, [rec(1, A, 'cli')])).toBe('terminal');
    expect(classifySession(A, [rec(1, A)])).toBe('terminal');
  });

  it('is none when no record names the session', () => {
    expect(classifySession(A, [rec(1, B, 'claude-vscode')])).toBe('none');
    expect(classifySession(A, [])).toBe('none');
  });
});

describe('live chat-panel sessions in this window', () => {
  const procs = [
    proc(HOST, 1, 'Code.exe'),
    proc(11, HOST, 'claude.exe', panelCmd),
    proc(12, HOST, 'claude.exe', panelCmd),
    proc(900, 1, 'Code.exe'),
    proc(13, 900, 'claude.exe', panelCmd),
    proc(14, 40, 'claude.exe', 'claude.exe'),
    proc(40, HOST, 'pwsh.exe'),
  ];
  const records = new Map([
    [11, rec(11, A, 'claude-vscode')],
    [12, rec(12, B, 'claude-vscode')],
    [13, rec(13, C, 'claude-vscode')],
    [14, rec(14, C, 'cli')],
    [99, rec(99, C, 'claude-vscode')],
  ]);

  it('counts only panel records of running claude processes under this editor', () => {
    expect(windowPanels(procs, records, HOST).map((r) => r.sid)).toEqual([A, B]);
  });

  it('trusts no panel when this editor process is unknown', () => {
    expect(windowPanels(procs, records, null)).toEqual([]);
  });

  it('answers panel with how many panels are live', () => {
    expect(panelMatch(A, procs, records, HOST)).toEqual({ kind: 'panel', panels: 2 });
  });

  it('gives null for a panel in another window, a gone record, or a terminal session', () => {
    expect(panelMatch(C, procs, records, HOST)).toBeNull();
    expect(panelMatch(A, procs, new Map(), HOST)).toBeNull();
    expect(panelMatch(A, procs.filter((p) => p.pid !== 11), records, HOST)).toBeNull();
  });
});
