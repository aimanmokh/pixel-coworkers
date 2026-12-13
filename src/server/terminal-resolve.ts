import type { PidRecord } from './claude-procs';
import { isClaudeProcess } from './claude-procs';
import type { Platform } from './launch';
import type { Proc } from './proc-list';
import { matchTerminal, type ActiveSession, type Match, type TermInfo } from './terminal-match';

/**
 * Session id → terminal, in order: a terminal Bullpen launched for it; Claude Code's own record
 * of which process is which session (pid file, command line); the user's earlier pick; one
 * Claude terminal in the session's project. Everything it touches is injected, so the editor
 * glue stays thin and the order is tested.
 */

export interface ResolverDeps {
  readonly platform: Platform;
  /** The terminal Bullpen launched for this session, still running. */
  launched(sid: string): number | null;
  /** The terminal the user picked for this session earlier in this window. */
  remembered(sid: string): number | null;
  terminals(): Promise<readonly TermInfo[]>;
  /** May throw (timeout, no permission): the caller copies instead and says why. */
  processes(): Promise<readonly Proc[]>;
  pidRecords(pids: readonly number[]): Promise<ReadonlyMap<number, PidRecord>>;
  sessionCwd(sid: string): Promise<string | null>;
  activeSessions(): Promise<readonly ActiveSession[]>;
}

const fallback = async <T>(p: Promise<T>, otherwise: T): Promise<T> => p.catch(() => otherwise);

export async function resolveTerminal(sid: string, deps: ResolverDeps): Promise<Match> {
  const launched = deps.launched(sid);
  if (launched !== null) return { kind: 'exact', key: launched, via: 'launched' };
  const terminals = await deps.terminals();
  if (terminals.length === 0) return { kind: 'none' };
  let procs: readonly Proc[];
  try {
    procs = await deps.processes();
  } catch (e: unknown) {
    return { kind: 'none', error: e instanceof Error ? e.message : String(e) };
  }
  const claudePids = procs.filter(isClaudeProcess).map((p) => p.pid);
  const [records, sessionCwd, active] = await Promise.all([
    fallback(deps.pidRecords(claudePids), new Map<number, PidRecord>()),
    fallback(deps.sessionCwd(sid), null),
    fallback(deps.activeSessions(), [] as readonly ActiveSession[]),
  ]);
  return matchTerminal({ sid, remembered: deps.remembered(sid), terminals, procs, records, sessionCwd, active, platform: deps.platform });
}

/** Results per session for a short while; cleared whenever a terminal opens, closes or exits. */
export class ResolutionCache {
  private readonly entries = new Map<string, { readonly match: Match; readonly at: number }>();

  constructor(private readonly ttlMs: number) {}

  get(sid: string, now: number): Match | undefined {
    const e = this.entries.get(sid);
    if (!e || now - e.at > this.ttlMs) return undefined;
    return e.match;
  }

  set(sid: string, match: Match, now: number): void {
    this.entries.set(sid, { match, at: now });
  }

  clear(): void {
    this.entries.clear();
  }
}
