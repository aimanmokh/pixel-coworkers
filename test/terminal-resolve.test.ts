import { describe, expect, it } from 'vitest';
import type { Proc } from '../src/server/proc-list';
import { ResolutionCache, resolveTerminal, type ResolverDeps } from '../src/server/terminal-resolve';

const A = '0f6c2a9e-4b1d-4c7e-9a2f-1234567890ab';
const proc = (pid: number, ppid: number, name: string, command = name): Proc => ({ pid, ppid, name, command });

function deps(over: Partial<ResolverDeps> = {}): ResolverDeps & { readonly calls: string[] } {
  const calls: string[] = [];
  const base: ResolverDeps = {
    platform: 'win32',
    launched: () => null,
    remembered: () => null,
    terminals: async () => {
      calls.push('terminals');
      return [{ key: 1, pid: 10, cwd: 'C:\\app', name: 'pwsh' }];
    },
    processes: async () => {
      calls.push('processes');
      return [proc(10, 1, 'pwsh.exe'), proc(11, 10, 'claude.exe')];
    },
    pidRecords: async (pids) => {
      calls.push(`records:${pids.join(',')}`);
      return new Map(pids.includes(11) ? [[11, { pid: 11, sid: A, cwd: 'C:\\app' }]] : []);
    },
    sessionCwd: async () => {
      calls.push('sessionCwd');
      return 'C:\\app';
    },
    activeSessions: async () => {
      calls.push('active');
      return [{ sid: A, cwd: 'C:\\app' }];
    },
  };
  return Object.assign({ ...base, ...over }, { calls });
}

describe('resolving a session to a terminal', () => {
  it('uses a Pixel Coworkers-launched terminal first, without listing processes', async () => {
    const d = deps({ launched: () => 7 });
    expect(await resolveTerminal(A, d)).toEqual({ kind: 'exact', key: 7, via: 'launched' });
    expect(d.calls).toEqual([]);
  });

  it('then the process tree, reading pid files only for claude processes', async () => {
    const d = deps();
    expect(await resolveTerminal(A, d)).toEqual({ kind: 'exact', key: 1, via: 'process' });
    expect(d.calls).toContain('records:11');
  });

  it('with no terminal open, still looks for the session in a Claude chat panel', async () => {
    const d = deps({ terminals: async () => [] });
    expect(await resolveTerminal(A, d)).toEqual({ kind: 'none' });
    expect(d.calls).toContain('processes');
  });

  it('answers panel for a live chat-panel session in this window, with how many panels there are', async () => {
    const panelCmd = 'claude.exe --output-format stream-json --input-format stream-json';
    const d = deps({
      hostPid: 500,
      terminals: async () => [],
      processes: async () => [proc(500, 1, 'Code.exe'), proc(21, 500, 'claude.exe', panelCmd), proc(22, 500, 'claude.exe', panelCmd)],
      pidRecords: async () =>
        new Map([
          [21, { pid: 21, sid: A, cwd: null, entrypoint: 'claude-vscode' }],
          [22, { pid: 22, sid: '11111111-2222-4333-8444-555555555555', cwd: null, entrypoint: 'claude-vscode' }],
        ]),
    });
    expect(await resolveTerminal(A, d)).toEqual({ kind: 'panel', panels: 2 });
  });

  it('prefers a terminal over a panel', async () => {
    const d = deps({ hostPid: 1 });
    expect(await resolveTerminal(A, d)).toEqual({ kind: 'exact', key: 1, via: 'process' });
  });

  it('falls back to the project when no pid file names the session', async () => {
    const d = deps({ pidRecords: async () => new Map() });
    expect(await resolveTerminal(A, d)).toEqual({ kind: 'exact', key: 1, via: 'project' });
  });

  it('reports a failed process listing, so the caller can copy and say why', async () => {
    const d = deps({
      processes: async () => {
        throw new Error('Pixel Coworkers could not list processes: timed out');
      },
    });
    expect(await resolveTerminal(A, d)).toEqual({ kind: 'none', error: 'Pixel Coworkers could not list processes: timed out' });
  });

  it('survives unreadable pid files and session folders', async () => {
    const d = deps({
      pidRecords: async () => {
        throw new Error('EACCES');
      },
      sessionCwd: async () => {
        throw new Error('EACCES');
      },
    });
    expect(await resolveTerminal(A, d)).toEqual({ kind: 'choose', keys: [1] });
  });
});

describe('the resolution cache', () => {
  it('keeps a result per session for a short while', () => {
    const cache = new ResolutionCache(10_000);
    cache.set(A, { kind: 'none' }, 1000);
    expect(cache.get(A, 5000)).toEqual({ kind: 'none' });
    expect(cache.get(A, 11_001)).toBeUndefined();
  });

  it('forgets everything when terminals change', () => {
    const cache = new ResolutionCache(10_000);
    cache.set(A, { kind: 'exact', key: 1, via: 'process' }, 0);
    cache.clear();
    expect(cache.get(A, 1)).toBeUndefined();
  });
});
