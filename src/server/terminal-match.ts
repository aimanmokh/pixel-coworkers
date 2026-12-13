import { isClaudeProcess, isInteractive, sessionFromArgs, terminalAncestor, type PidRecord } from './claude-procs';
import type { Platform } from './launch';
import type { Proc } from './proc-list';

/**
 * Which editor terminal a Claude Code session runs in, decided from plain data. Only a terminal
 * with an interactive Claude Code process under it is ever a candidate; an exact answer needs
 * the session named by Claude Code itself (pid file or command line), the user's own earlier
 * pick, or a project with exactly one such terminal and exactly one session. Anything less is a
 * choice for the user.
 */

export interface TermInfo {
  /** The caller's handle for the terminal. */
  readonly key: number;
  readonly pid: number | null;
  /** The shell's working folder, when shell integration reports it. */
  readonly cwd: string | null;
  readonly name: string;
}

export interface ClaudeTerminal {
  readonly key: number;
  /** Sessions Claude Code named for the processes under it. */
  readonly sids: ReadonlySet<string>;
  /** Some claude process under it could not be told apart. */
  readonly unknown: boolean;
  readonly cwd: string | null;
  readonly name: string;
}

export interface ActiveSession {
  readonly sid: string;
  readonly cwd: string;
}

export interface MatchInput {
  readonly sid: string;
  readonly remembered: number | null;
  readonly terminals: readonly TermInfo[];
  readonly procs: readonly Proc[];
  readonly records: ReadonlyMap<number, PidRecord>;
  readonly sessionCwd: string | null;
  readonly active: readonly ActiveSession[];
  readonly platform: Platform;
}

export type Match =
  | { readonly kind: 'exact'; readonly key: number; readonly via: 'launched' | 'remembered' | 'process' | 'project' }
  | { readonly kind: 'choose'; readonly keys: readonly number[] }
  /** Not in a terminal but live in a Claude Code chat panel of this window (see panel-match.ts). */
  | { readonly kind: 'panel'; readonly panels: number }
  | { readonly kind: 'none'; readonly error?: string };

export function samePath(a: string, b: string, platform: Platform): boolean {
  const norm = (p: string): string => {
    const s = platform === 'win32' ? p.replace(/\//g, '\\').toLowerCase() : p;
    return s.replace(/[\\/]+$/, '');
  };
  return norm(a) === norm(b);
}

/** The interactive claude processes, each with its session (if known). */
function liveClaudes(procs: readonly Proc[], records: ReadonlyMap<number, PidRecord>): { readonly pid: number; readonly sid: string | null }[] {
  return procs.filter((p) => isClaudeProcess(p) && isInteractive(p.command)).map((p) => ({ pid: p.pid, sid: records.get(p.pid)?.sid ?? sessionFromArgs(p.command) }));
}

export function claudeTerminals(terminals: readonly TermInfo[], procs: readonly Proc[], records: ReadonlyMap<number, PidRecord>): ClaudeTerminal[] {
  const byPid = new Map(procs.map((p) => [p.pid, p]));
  const termPids = new Set(terminals.flatMap((t) => (t.pid === null ? [] : [t.pid])));
  const found = new Map<number, { sids: Set<string>; unknown: boolean }>();
  for (const c of liveClaudes(procs, records)) {
    const at = terminalAncestor(c.pid, byPid, termPids);
    if (at === null) continue;
    const entry = found.get(at) ?? { sids: new Set<string>(), unknown: false };
    if (c.sid) entry.sids.add(c.sid);
    else entry.unknown = true;
    found.set(at, entry);
  }
  return terminals.flatMap((t) => {
    const e = t.pid === null ? undefined : found.get(t.pid);
    return e ? [{ key: t.key, sids: e.sids, unknown: e.unknown, cwd: t.cwd, name: t.name }] : [];
  });
}

/** Sessions any claude process (in a terminal or not) is known to be. */
function placedSessions(procs: readonly Proc[], records: ReadonlyMap<number, PidRecord>): Set<string> {
  return new Set(liveClaudes(procs, records).flatMap((c) => (c.sid ? [c.sid] : [])));
}

/** A terminal that may hold the session: an unknown claude and no other named session. */
const open = (c: ClaudeTerminal): boolean => c.unknown && c.sids.size === 0;

function projectMatch(input: MatchInput, unknowns: readonly ClaudeTerminal[]): ClaudeTerminal[] {
  const cwd = input.sessionCwd;
  if (!cwd) return [];
  return unknowns.filter((c) => c.cwd !== null && samePath(c.cwd, cwd, input.platform));
}

function onlySessionThere(input: MatchInput): boolean {
  const cwd = input.sessionCwd;
  if (!cwd) return false;
  const placed = placedSessions(input.procs, input.records);
  const peers = input.active.filter((a) => samePath(a.cwd, cwd, input.platform) && !placed.has(a.sid));
  return peers.length === 1 && peers[0]!.sid === input.sid;
}

export function matchTerminal(input: MatchInput): Match {
  const cts = claudeTerminals(input.terminals, input.procs, input.records);
  const mine = cts.filter((c) => c.sids.has(input.sid));
  if (mine.length === 1 && mine[0]!.sids.size === 1) return { kind: 'exact', key: mine[0]!.key, via: 'process' };
  if (mine.length > 0) return { kind: 'choose', keys: mine.map((c) => c.key) };
  const unknowns = cts.filter(open);
  const picked = unknowns.find((c) => c.key === input.remembered);
  if (picked) return { kind: 'exact', key: picked.key, via: 'remembered' };
  const here = projectMatch(input, unknowns);
  if (here.length === 1 && onlySessionThere(input)) return { kind: 'exact', key: here[0]!.key, via: 'project' };
  if (unknowns.length === 0) return { kind: 'none' };
  const rest = unknowns.filter((c) => !here.includes(c));
  return { kind: 'choose', keys: [...here, ...rest].map((c) => c.key) };
}
