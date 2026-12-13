import { execFile } from 'node:child_process';
import { posix, win32 } from 'node:path';
import type { Platform } from './launch';

/**
 * The computer's processes with their parents, read on demand (never on a timer) so the editor can
 * find which terminal a Claude Code session runs in. The lister is run by its full system path
 * with a fixed argument list: nothing from a session, a transcript or the page is ever part of it.
 */

export interface Proc {
  readonly pid: number;
  readonly ppid: number;
  /** The program's file name, e.g. claude.exe or node. */
  readonly name: string;
  /** The full command line ('' when the system hides it). */
  readonly command: string;
}

export const LIST_TIMEOUT_MS = 3000;
const MAX_OUTPUT = 32 * 1024 * 1024;
const WIN_SCRIPT = 'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine | ConvertTo-Json -Compress';
const DEFAULT_ROOT = 'C:\\Windows';
const PLAIN_ROOT = /^[A-Za-z]:\\[\w .\\-]*$/;

export type Runner = (file: string, args: readonly string[], timeoutMs: number) => Promise<string>;

export interface ProcEnv {
  readonly platform: Platform;
  /** %SystemRoot% on Windows; only a plain local folder is used. */
  readonly systemRoot?: string;
}

export function processListCommand(env: ProcEnv): { readonly file: string; readonly args: readonly string[] } {
  if (env.platform !== 'win32') return { file: '/bin/ps', args: ['-A', '-o', 'pid=,ppid=,args='] };
  const root = env.systemRoot && PLAIN_ROOT.test(env.systemRoot) ? env.systemRoot.replace(/\\+$/, '') : DEFAULT_ROOT;
  const file = `${root}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`;
  return { file, args: ['-NoProfile', '-NonInteractive', '-Command', WIN_SCRIPT] };
}

const isPid = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

function winProc(v: unknown): Proc | null {
  if (typeof v !== 'object' || v === null) return null;
  const r = v as Record<string, unknown>;
  if (!isPid(r.ProcessId) || !isPid(r.ParentProcessId) || typeof r.Name !== 'string') return null;
  return { pid: r.ProcessId, ppid: r.ParentProcessId, name: r.Name, command: typeof r.CommandLine === 'string' ? r.CommandLine : '' };
}

/** PowerShell's ConvertTo-Json output: an array, or a bare object when there is only one. */
export function parseWindowsProcs(json: string): Proc[] {
  if (!json.trim()) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Pixel Coworkers could not read the process list (unexpected output).');
  }
  const items = Array.isArray(parsed) ? parsed : [parsed];
  return items.map(winProc).filter((p): p is Proc => p !== null);
}

const PS_LINE = /^\s*(\d+)\s+(\d+)\s+(\S.*)$/;

/** The program name: the last path part of the first word (quotes dropped). */
function programName(command: string): string {
  const first = command.startsWith('"') ? command.slice(1).split('"')[0] ?? '' : command.split(/\s+/)[0] ?? '';
  return posix.basename(win32.basename(first));
}

/** `ps -A -o pid=,ppid=,args=` lines. */
export function parsePsProcs(text: string): Proc[] {
  const procs: Proc[] = [];
  for (const line of text.split('\n')) {
    const m = PS_LINE.exec(line.trimEnd());
    if (!m) continue;
    const command = m[3]!;
    procs.push({ pid: Number(m[1]), ppid: Number(m[2]), name: programName(command), command });
  }
  return procs;
}

export async function listProcesses(env: ProcEnv, run: Runner): Promise<Proc[]> {
  const { file, args } = processListCommand(env);
  let out: string;
  try {
    out = await run(file, args, LIST_TIMEOUT_MS);
  } catch (e: unknown) {
    throw new Error(`Pixel Coworkers could not list processes: ${e instanceof Error ? e.message : String(e)}`);
  }
  return env.platform === 'win32' ? parseWindowsProcs(out) : parsePsProcs(out);
}

/** execFile with no shell, a timeout, a hidden window and a size cap. */
export const execRunner: Runner = (file, args, timeoutMs) =>
  new Promise((resolve, reject) => {
    execFile(file, [...args], { timeout: timeoutMs, maxBuffer: MAX_OUTPUT, windowsHide: true, encoding: 'utf8' }, (err, stdout) => {
      if (err) reject(err.killed ? new Error(`timed out after ${timeoutMs} ms`) : err);
      else resolve(stdout);
    });
  });
