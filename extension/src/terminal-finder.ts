import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import * as vscode from 'vscode';
import { readPidRecords } from '../../src/server/claude-procs';
import { recentSessions, type Platform, type RecentSession } from '../../src/server/launch';
import { execRunner, listProcesses } from '../../src/server/proc-list';
import type { Match, TermInfo } from '../../src/server/terminal-match';
import { ResolutionCache, resolveTerminal, type ResolverDeps } from '../../src/server/terminal-resolve';

/**
 * Finds the VS Code terminal running a Claude Code session (any terminal, not only ones Pixel Coworkers
 * launched). The decisions live in src/server/terminal-resolve.ts; this wires them to the
 * editor's terminals, the process list (read only when asked, with a timeout) and Claude Code's
 * files. Results are cached briefly per session and dropped whenever a terminal opens, closes,
 * exits or reports its folder.
 */

const CLAUDE = join(homedir(), '.claude');
const CACHE_MS = 15_000;
const PID_WAIT_MS = 1000;
const SESSION_WINDOW_MS = 14 * 86_400_000;
const ACTIVE_WINDOW_MS = 12 * 3_600_000;

export function folderOf(t: vscode.Terminal): string | null {
  const live = t.shellIntegration?.cwd?.fsPath;
  if (live) return live;
  const cwd = 'cwd' in t.creationOptions ? t.creationOptions.cwd : undefined;
  return typeof cwd === 'string' ? cwd : (cwd?.fsPath ?? null);
}

async function pidOf(t: vscode.Terminal): Promise<number | null> {
  const timeout = new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), PID_WAIT_MS));
  const pid = await Promise.race([Promise.resolve(t.processId), timeout]).catch(() => undefined);
  return typeof pid === 'number' ? pid : null;
}

export class TerminalFinder implements vscode.Disposable {
  private readonly cache = new ResolutionCache(CACHE_MS);
  private readonly picks = new Map<string, vscode.Terminal>();
  private readonly keys = new WeakMap<vscode.Terminal, number>();
  private readonly byKey = new Map<number, vscode.Terminal>();
  private nextKey = 1;
  private readonly subs: vscode.Disposable[];

  constructor(private readonly launched: (sid: string) => vscode.Terminal | null) {
    const clear = (): void => this.cache.clear();
    // Shell-integration events arrived in VS Code 1.93; older editors simply lack them.
    const optional = [vscode.window.onDidChangeTerminalShellIntegration?.(clear), vscode.window.onDidEndTerminalShellExecution?.(clear)];
    this.subs = [
      vscode.window.onDidOpenTerminal(clear),
      vscode.window.onDidCloseTerminal((t) => this.forget(t)),
      ...optional.filter((d): d is vscode.Disposable => d !== undefined),
    ];
  }

  dispose(): void {
    for (const s of this.subs) s.dispose();
  }

  /** The cached answer if fresh, otherwise a new lookup. */
  async find(sid: string): Promise<Match> {
    const cached = this.cache.get(sid, Date.now());
    if (cached && this.stillOpen(cached)) return cached;
    const match = await resolveTerminal(sid, this.deps());
    this.cache.set(sid, match, Date.now());
    return match;
  }

  /** The terminal for a key from a match, if it is still open and running. */
  terminal(key: number): vscode.Terminal | null {
    const t = this.byKey.get(key);
    return t && vscode.window.terminals.includes(t) && t.exitStatus === undefined ? t : null;
  }

  /** The user said which terminal this session is in: remember it for this window. */
  remember(sid: string, term: vscode.Terminal): void {
    this.picks.set(sid, term);
    this.cache.clear();
  }

  /** A chat-panel answer is never reused: the panel may have closed, and then the words are copied. */
  private stillOpen(m: Match): boolean {
    if (m.kind === 'panel') return false;
    return m.kind === 'none' || (m.kind === 'exact' ? [m.key] : m.keys).every((k) => this.terminal(k) !== null);
  }

  private forget(t: vscode.Terminal): void {
    for (const [sid, picked] of this.picks) if (picked === t) this.picks.delete(sid);
    const key = this.keys.get(t);
    if (key !== undefined) this.byKey.delete(key);
    this.cache.clear();
  }

  private keyOf(t: vscode.Terminal): number {
    let key = this.keys.get(t);
    if (key === undefined) {
      key = this.nextKey++;
      this.keys.set(t, key);
    }
    this.byKey.set(key, t);
    return key;
  }

  private async terminals(): Promise<TermInfo[]> {
    const open = vscode.window.terminals.filter((t) => t.exitStatus === undefined);
    return Promise.all(open.map(async (t) => ({ key: this.keyOf(t), pid: await pidOf(t), cwd: folderOf(t), name: t.name })));
  }

  private deps(): ResolverDeps {
    let recent: Promise<RecentSession[]> | null = null;
    const sessions = (): Promise<RecentSession[]> => (recent ??= recentSessions(join(CLAUDE, 'projects'), SESSION_WINDOW_MS));
    const live = (t: vscode.Terminal | null | undefined): number | null => (t && t.exitStatus === undefined ? this.keyOf(t) : null);
    return {
      platform: process.platform as Platform,
      hostPid: process.pid,
      launched: (sid) => live(this.launched(sid)),
      remembered: (sid) => live(this.picks.get(sid)),
      terminals: () => this.terminals(),
      processes: () => listProcesses({ platform: process.platform as Platform, systemRoot: process.env.SystemRoot }, execRunner),
      pidRecords: (pids) => readPidRecords(join(CLAUDE, 'sessions'), pids, (p) => readFile(p, 'utf8')),
      sessionCwd: async (sid) => (await sessions()).find((s) => s.sid === sid)?.cwd ?? null,
      activeSessions: async () => (await sessions()).filter((s) => Date.now() - s.mtime <= ACTIVE_WINDOW_MS),
    };
  }
}
