import { join, posix, win32 } from 'node:path';
import { isSessionId } from './launch';
import type { Proc } from './proc-list';

/**
 * Telling which processes are Claude Code sessions, which session each one is, and which
 * terminal it runs under. Pure apart from reading Claude Code's own pid files
 * (~/.claude/sessions/<pid>.json), which are validated field by field.
 */

const NATIVE = /^claude(\.exe)?$/i;
const RUNTIME = /^(node|bun)(\.exe)?$/i;
const NPM_PACKAGE = /@anthropic-ai[\\/]claude-code[\\/]|[\\/]claude-code[\\/]cli\.m?js\b/i;

export function isClaudeProcess(p: Proc): boolean {
  if (NATIVE.test(p.name)) return true;
  return RUNTIME.test(p.name) && NPM_PACKAGE.test(p.command);
}

/** Command-line words, quotes removed (good enough for flags and ids; never executed). */
function words(command: string): string[] {
  return (command.match(/"[^"]*"|\S+/g) ?? []).map((w) => w.replace(/^"|"$/g, ''));
}

const NOT_INTERACTIVE = new Set(['-p', '--print', 'stream-json', '--output-format=stream-json', '--input-format=stream-json']);

/** A session someone types into: not print mode, not the SDK / chat-panel stream-json mode. */
export function isInteractive(command: string): boolean {
  return !words(command).some((w) => NOT_INTERACTIVE.has(w));
}

function flagValue(ws: readonly string[], names: readonly string[]): string | null {
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i]!;
    if (names.includes(w)) return ws[i + 1] ?? null;
    const eq = names.find((n) => n.startsWith('--') && w.startsWith(`${n}=`));
    if (eq) return w.slice(eq.length + 1);
  }
  return null;
}

/** --session-id wins; --resume / -r count unless the session is forked into a new id. */
export function sessionFromArgs(command: string): string | null {
  const ws = words(command);
  const own = flagValue(ws, ['--session-id']);
  if (own && isSessionId(own)) return own;
  if (ws.includes('--fork-session')) return null;
  const resumed = flagValue(ws, ['--resume', '-r']);
  return resumed && isSessionId(resumed) ? resumed : null;
}

const MAX_DEPTH = 64;

/** The nearest terminal process at or above `pid`, or null. */
export function terminalAncestor(pid: number, byPid: ReadonlyMap<number, Proc>, terminalPids: ReadonlySet<number>): number | null {
  const seen = new Set<number>();
  let cur: number | undefined = pid;
  while (cur !== undefined && cur > 0 && !seen.has(cur) && seen.size < MAX_DEPTH) {
    if (terminalPids.has(cur)) return cur;
    seen.add(cur);
    cur = byPid.get(cur)?.ppid;
  }
  return null;
}

export interface PidRecord {
  readonly pid: number;
  readonly sid: string;
  readonly cwd: string | null;
  /** How the session was started: "cli" in a terminal, "claude-vscode" in the editor's chat panel. */
  readonly entrypoint?: string;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const ENTRYPOINT = /^[a-z0-9._-]{1,40}$/i;

function safeFolder(v: unknown): string | null {
  if (typeof v !== 'string' || !v || v.includes('\0') || /^(\\\\|\/\/)/.test(v)) return null;
  return win32.isAbsolute(v) || posix.isAbsolute(v) ? v : null;
}

/** One pid file: its pid must match the file name, the id must be a session id, the kind interactive. */
export function parsePidRecord(raw: string, filePid: number): PidRecord | null {
  let r: unknown;
  try {
    r = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(r) || r.pid !== filePid) return null;
  if (typeof r.sessionId !== 'string' || !isSessionId(r.sessionId)) return null;
  if (r.kind !== undefined && r.kind !== 'interactive') return null;
  const base = { pid: filePid, sid: r.sessionId, cwd: safeFolder(r.cwd) };
  return typeof r.entrypoint === 'string' && ENTRYPOINT.test(r.entrypoint) ? { ...base, entrypoint: r.entrypoint } : base;
}

export type ReadText = (path: string) => Promise<string>;

/** Read <dir>/<pid>.json for the given pids only; missing or bad files are skipped. */
export async function readPidRecords(dir: string, pids: readonly number[], read: ReadText): Promise<Map<number, PidRecord>> {
  const found = await Promise.all(
    pids.map(async (pid) => {
      const raw = await read(join(dir, `${pid}.json`)).catch(() => null);
      return raw === null ? null : parsePidRecord(raw, pid);
    }),
  );
  return new Map(found.filter((r): r is PidRecord => r !== null).map((r) => [r.pid, r]));
}
