import { describe, expect, it } from 'vitest';
import { listProcesses, parsePsProcs, parseWindowsProcs, processListCommand, type Runner } from '../src/server/proc-list';

describe('the Windows process list (PowerShell JSON)', () => {
  it('reads an array of processes', () => {
    const json = JSON.stringify([
      { ProcessId: 4, ParentProcessId: 0, Name: 'System', CommandLine: null },
      { ProcessId: 812, ParentProcessId: 700, Name: 'claude.exe', CommandLine: 'C:\\bin\\claude.exe --resume x' },
    ]);
    expect(parseWindowsProcs(json)).toEqual([
      { pid: 4, ppid: 0, name: 'System', command: '' },
      { pid: 812, ppid: 700, name: 'claude.exe', command: 'C:\\bin\\claude.exe --resume x' },
    ]);
  });

  it('reads a single object (ConvertTo-Json drops the array for one item)', () => {
    expect(parseWindowsProcs('{"ProcessId":9,"ParentProcessId":1,"Name":"a.exe","CommandLine":"a"}')).toEqual([{ pid: 9, ppid: 1, name: 'a.exe', command: 'a' }]);
  });

  it('skips malformed entries instead of guessing', () => {
    const json = JSON.stringify([{ ProcessId: 'x', ParentProcessId: 1, Name: 'a' }, { ProcessId: -3, ParentProcessId: 1, Name: 'b' }, 7, null, { ProcessId: 5, ParentProcessId: 1, Name: 'ok' }]);
    expect(parseWindowsProcs(json)).toEqual([{ pid: 5, ppid: 1, name: 'ok', command: '' }]);
  });

  it('throws a clear error on output that is not JSON', () => {
    expect(() => parseWindowsProcs('Access denied')).toThrow(/process list/);
  });

  it('treats empty output as no processes', () => {
    expect(parseWindowsProcs('  ')).toEqual([]);
  });
});

describe('the ps process list (macOS, Linux)', () => {
  it('reads pid, parent and the full command, naming each by its program', () => {
    const text = ['    1     0 /sbin/launchd', '  420   300 /usr/local/bin/claude --resume abc', ' 9001   420 node /opt/lib/node_modules/@anthropic-ai/claude-code/cli.js', ''].join('\n');
    expect(parsePsProcs(text)).toEqual([
      { pid: 1, ppid: 0, name: 'launchd', command: '/sbin/launchd' },
      { pid: 420, ppid: 300, name: 'claude', command: '/usr/local/bin/claude --resume abc' },
      { pid: 9001, ppid: 420, name: 'node', command: 'node /opt/lib/node_modules/@anthropic-ai/claude-code/cli.js' },
    ]);
  });

  it('skips lines it cannot read', () => {
    expect(parsePsProcs('garbage\n  12 x cmd\n  13 1\n  14 1 ok')).toEqual([{ pid: 14, ppid: 1, name: 'ok', command: 'ok' }]);
  });
});

describe('how the process list is asked for', () => {
  it('runs PowerShell by its full system path with a fixed script on Windows', () => {
    const cmd = processListCommand({ platform: 'win32', systemRoot: 'C:\\Windows' });
    expect(cmd.file).toBe('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe');
    expect(cmd.args).toContain('-NoProfile');
    expect(cmd.args.at(-1)).toMatch(/^Get-CimInstance Win32_Process \| Select-Object ProcessId,ParentProcessId,Name,CommandLine \| ConvertTo-Json -Compress$/);
  });

  it('ignores a system root that is not a plain local folder', () => {
    expect(processListCommand({ platform: 'win32', systemRoot: '\\\\evil\\share' }).file).toBe('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe');
    expect(processListCommand({ platform: 'win32', systemRoot: 'C:\\x" & calc' }).file).toBe('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe');
  });

  it('runs /bin/ps elsewhere', () => {
    expect(processListCommand({ platform: 'linux' })).toEqual({ file: '/bin/ps', args: ['-A', '-o', 'pid=,ppid=,args='] });
    expect(processListCommand({ platform: 'darwin' }).file).toBe('/bin/ps');
  });

  it('passes a timeout and parses what comes back', async () => {
    const calls: unknown[] = [];
    const run: Runner = async (file, args, timeoutMs) => {
      calls.push({ file, args, timeoutMs });
      return '  5 1 /usr/bin/claude';
    };
    const procs = await listProcesses({ platform: 'linux' }, run);
    expect(procs).toEqual([{ pid: 5, ppid: 1, name: 'claude', command: '/usr/bin/claude' }]);
    expect(calls).toEqual([{ file: '/bin/ps', args: ['-A', '-o', 'pid=,ppid=,args='], timeoutMs: 3000 }]);
  });

  it('reports a failed or timed-out listing as an error', async () => {
    const run: Runner = async () => {
      throw new Error('timed out');
    };
    await expect(listProcesses({ platform: 'linux' }, run)).rejects.toThrow(/could not list processes: timed out/);
  });
});
