import { describe, expect, it } from 'vitest';
import type { PidRecord } from '../src/server/claude-procs';
import type { Proc } from '../src/server/proc-list';
import { claudeTerminals, matchTerminal, samePath, type MatchInput, type TermInfo } from '../src/server/terminal-match';

const A = '0f6c2a9e-4b1d-4c7e-9a2f-1234567890ab';
const B = '11111111-2222-4333-8444-555555555555';
const C = '22222222-3333-4444-8555-666666666666';
const proc = (pid: number, ppid: number, name: string, command = name): Proc => ({ pid, ppid, name, command });
const term = (key: number, pid: number | null, cwd: string | null = null): TermInfo => ({ key, pid, cwd, name: `t${key}` });
const rec = (pid: number, sid: string, cwd: string | null = null): [number, PidRecord] => [pid, { pid, sid, cwd }];

function input(over: Partial<MatchInput>): MatchInput {
  return { sid: A, remembered: null, terminals: [], procs: [], records: new Map(), sessionCwd: null, active: [], platform: 'win32', ...over };
}

describe('paths', () => {
  it('compares folders ignoring case and slashes on Windows only', () => {
    expect(samePath('C:\\Work\\App\\', 'c:/work/app', 'win32')).toBe(true);
    expect(samePath('/work/App', '/work/app', 'linux')).toBe(false);
    expect(samePath('/work/app/', '/work/app', 'darwin')).toBe(true);
  });
});

describe('terminals running Claude Code', () => {
  it('pairs each interactive claude process with the terminal above it and its session', () => {
    const procs = [proc(10, 1, 'pwsh.exe'), proc(11, 10, 'claude.exe', `claude --resume ${A}`), proc(20, 1, 'pwsh.exe'), proc(21, 20, 'claude.exe'), proc(30, 1, 'pwsh.exe')];
    const cts = claudeTerminals([term(1, 10), term(2, 20), term(3, 30)], procs, new Map([rec(21, B)]));
    expect(cts.map((c) => ({ key: c.key, sids: [...c.sids], unknown: c.unknown }))).toEqual([
      { key: 1, sids: [A], unknown: false },
      { key: 2, sids: [B], unknown: false },
    ]);
  });

  it('ignores print-mode and chat-panel claude processes, even under a terminal', () => {
    const procs = [proc(10, 1, 'bash'), proc(11, 10, 'claude', 'claude -p hello'), proc(12, 10, 'claude', 'claude --output-format stream-json')];
    expect(claudeTerminals([term(1, 10)], procs, new Map())).toEqual([]);
  });

  it('marks a claude whose session cannot be told as unknown', () => {
    const cts = claudeTerminals([term(1, 10, 'C:\\w')], [proc(10, 1, 'pwsh.exe'), proc(11, 10, 'claude.exe')], new Map());
    expect(cts).toEqual([{ key: 1, sids: new Set(), unknown: true, cwd: 'C:\\w', name: 't1' }]);
  });

  it('trusts the pid file over the command line (a /clear or resume picker changes the session)', () => {
    const cts = claudeTerminals([term(1, 10)], [proc(10, 1, 'pwsh.exe'), proc(11, 10, 'claude.exe', `claude --resume ${A}`)], new Map([rec(11, B)]));
    expect([...cts[0]!.sids]).toEqual([B]);
  });
});

describe('matching a session to a terminal', () => {
  const twoTerms = [term(1, 10, 'C:\\app'), term(2, 20, 'C:\\app')];

  it('is exact when the pid file names the session', () => {
    const procs = [proc(10, 1, 'pwsh.exe'), proc(11, 10, 'claude.exe'), proc(20, 1, 'pwsh.exe'), proc(21, 20, 'claude.exe')];
    const m = matchTerminal(input({ terminals: twoTerms, procs, records: new Map([rec(11, B), rec(21, A)]) }));
    expect(m).toEqual({ kind: 'exact', key: 2, via: 'process' });
  });

  it('is exact when the command line names the session', () => {
    const procs = [proc(10, 1, 'pwsh.exe'), proc(11, 10, 'claude.exe', `claude -r ${A}`)];
    expect(matchTerminal(input({ terminals: twoTerms, procs }))).toEqual({ kind: 'exact', key: 1, via: 'process' });
  });

  it('asks when one terminal holds two different sessions', () => {
    const procs = [proc(10, 1, 'pwsh.exe'), proc(11, 10, 'claude.exe', `claude -r ${A}`), proc(12, 10, 'claude.exe', `claude -r ${B}`)];
    expect(matchTerminal(input({ terminals: twoTerms, procs }))).toEqual({ kind: 'choose', keys: [1] });
  });

  it('matches by project when exactly one unknown claude terminal and one session are there', () => {
    const procs = [proc(10, 1, 'pwsh.exe'), proc(11, 10, 'claude.exe'), proc(20, 1, 'pwsh.exe')];
    const m = matchTerminal(input({ terminals: twoTerms, procs, sessionCwd: 'c:/app', active: [{ sid: A, cwd: 'C:\\app' }, { sid: C, cwd: 'C:\\other' }] }));
    expect(m).toEqual({ kind: 'exact', key: 1, via: 'project' });
  });

  it('does not count sessions already placed elsewhere as rivals in the project', () => {
    const procs = [proc(10, 1, 'pwsh.exe'), proc(11, 10, 'claude.exe'), proc(90, 1, 'claude.exe')];
    const m = matchTerminal(input({ terminals: twoTerms, procs, records: new Map([rec(90, B)]), sessionCwd: 'C:\\app', active: [{ sid: A, cwd: 'C:\\app' }, { sid: B, cwd: 'C:\\app' }] }));
    expect(m).toEqual({ kind: 'exact', key: 1, via: 'project' });
  });

  it('asks instead of guessing when two sessions share the project', () => {
    const procs = [proc(10, 1, 'pwsh.exe'), proc(11, 10, 'claude.exe')];
    const m = matchTerminal(input({ terminals: twoTerms, procs, sessionCwd: 'C:\\app', active: [{ sid: A, cwd: 'C:\\app' }, { sid: C, cwd: 'C:\\app' }] }));
    expect(m).toEqual({ kind: 'choose', keys: [1] });
  });

  it('asks when two unknown claude terminals are in the project, listing project ones first', () => {
    const terminals = [term(3, 30, 'C:\\elsewhere'), ...twoTerms];
    const procs = [proc(10, 1, 'a'), proc(11, 10, 'claude.exe'), proc(20, 1, 'a'), proc(21, 20, 'claude.exe'), proc(30, 1, 'a'), proc(31, 30, 'claude.exe')];
    const m = matchTerminal(input({ terminals, procs, sessionCwd: 'C:\\app', active: [{ sid: A, cwd: 'C:\\app' }] }));
    expect(m).toEqual({ kind: 'choose', keys: [1, 2, 3] });
  });

  it('never offers a terminal whose claude is known to be another session', () => {
    const procs = [proc(10, 1, 'pwsh.exe'), proc(11, 10, 'claude.exe', `claude -r ${B}`)];
    expect(matchTerminal(input({ terminals: twoTerms, procs }))).toEqual({ kind: 'none' });
  });

  it('finds nothing when no terminal runs claude', () => {
    expect(matchTerminal(input({ terminals: twoTerms, procs: [proc(10, 1, 'pwsh.exe')] }))).toEqual({ kind: 'none' });
  });

  it('keeps the user\'s earlier pick while that terminal still runs an unknown claude', () => {
    const procs = [proc(10, 1, 'pwsh.exe'), proc(11, 10, 'claude.exe'), proc(20, 1, 'pwsh.exe'), proc(21, 20, 'claude.exe')];
    expect(matchTerminal(input({ terminals: twoTerms, procs, remembered: 2 }))).toEqual({ kind: 'exact', key: 2, via: 'remembered' });
  });

  it('drops the earlier pick once its claude has exited or turns out to be another session', () => {
    const gone = [proc(10, 1, 'pwsh.exe'), proc(11, 10, 'claude.exe'), proc(20, 1, 'pwsh.exe')];
    expect(matchTerminal(input({ terminals: twoTerms, procs: gone, remembered: 2 }))).toEqual({ kind: 'choose', keys: [1] });
    const other = [proc(20, 1, 'pwsh.exe'), proc(21, 20, 'claude.exe', `claude -r ${B}`)];
    expect(matchTerminal(input({ terminals: twoTerms, procs: other, remembered: 2 }))).toEqual({ kind: 'none' });
  });
});
