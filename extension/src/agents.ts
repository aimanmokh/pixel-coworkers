import { randomUUID } from 'node:crypto';
import { statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import * as vscode from 'vscode';
import { talkRoute, terminalText } from '../../src/core/talk';
import { isSessionId, recentSessions, resolveLauncher, terminalSpec, type Platform, type RecentSession, type TerminalSpec } from '../../src/server/launch';

/**
 * Claude Code sessions started from Bullpen, each in its own terminal that runs Claude Code
 * directly (no shell, so nothing is typed or parsed). A new session gets an id up front
 * (--session-id), so the office knows which terminal belongs to which person. Every launch is
 * the user's own pick in a quick pick or a confirmation; the page can only ask. The terminal
 * closes when Claude Code exits.
 */

const RECENT_WINDOW_MS = 14 * 86_400_000;
const PROJECTS = join(homedir(), '.claude', 'projects');

function launcher(): string {
  return vscode.workspace.getConfiguration('bullpen').get<string>('claudeCommand', 'claude').trim() || 'claude';
}

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Resolve the launcher on PATH (never from the project folder) and build what the terminal runs. */
function launchSpec(kind: 'new' | 'resume', sid: string): TerminalSpec {
  const platform = process.platform as Platform;
  const env = { PATH: process.env.PATH ?? process.env.Path ?? '', PATHEXT: process.env.PATHEXT, platform, exists: isFile };
  return terminalSpec(resolveLauncher(launcher(), env), kind, sid, platform, process.env.ComSpec);
}

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function ago(ms: number): string {
  const mins = Math.round(ms / 60_000);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  return hours < 48 ? `${hours} h ago` : `${Math.round(hours / 24)} days ago`;
}

export class AgentTerminals implements vscode.Disposable {
  private readonly terminals = new Map<string, vscode.Terminal>();
  private readonly closing: vscode.Disposable;
  private readonly changed = new vscode.EventEmitter<void>();
  /** A Bullpen terminal opened or closed: the office page is told which sessions it can type into. */
  readonly onDidChange = this.changed.event;

  constructor() {
    this.closing = vscode.window.onDidCloseTerminal((t) => {
      for (const [sid, term] of this.terminals) if (term === t) this.terminals.delete(sid);
      this.changed.fire();
    });
  }

  dispose(): void {
    this.closing.dispose();
    this.changed.dispose();
  }

  /** Sessions whose terminal Bullpen launched and that are still running. */
  launched(): string[] {
    return [...this.terminals].filter(([, t]) => t.exitStatus === undefined).map(([sid]) => sid);
  }

  /**
   * Words from the boss in the office, already cleaned (core/talk.ts). Typed into the session's
   * terminal only when Bullpen launched it, as input to Claude Code (never a command line);
   * otherwise copied to the clipboard for the user to paste. Nothing here answers a permission prompt.
   */
  async talk(sid: string, text: string): Promise<void> {
    const term = this.terminals.get(sid);
    if (term && talkRoute(sid, new Set(this.launched())) === 'send') {
      term.sendText(terminalText(text), true);
      term.show(true);
      return;
    }
    try {
      await vscode.env.clipboard.writeText(text);
      void vscode.window.showInformationMessage('Bullpen: Copied — paste it into the session. It was not launched from Bullpen, so its terminal cannot be found.');
    } catch {
      void vscode.window.showErrorMessage('Bullpen: could not copy the message to the clipboard.');
    }
  }

  /** Bring the session's terminal forward; false when Bullpen did not start it. */
  focus(sid: string): boolean {
    const term = this.terminals.get(sid);
    if (!term) return false;
    term.show(false);
    return true;
  }

  /** Pick a folder, then start a fresh Claude Code session there. */
  async newAgent(): Promise<void> {
    const folder = await this.pickFolder();
    if (!folder) return;
    this.start(folder, 'new', randomUUID(), `Claude · ${basename(folder)}`);
  }

  /** Pick one of the last two weeks' sessions and resume it in a new terminal. */
  async resumeRecent(): Promise<void> {
    const sessions = (await recentSessions(PROJECTS, RECENT_WINDOW_MS)).filter((s) => !this.terminals.has(s.sid));
    if (sessions.length === 0) {
      void vscode.window.showInformationMessage('Bullpen: no Claude Code sessions from the last two weeks to resume.');
      return;
    }
    const now = Date.now();
    const pick = await vscode.window.showQuickPick(
      sessions.map((s) => ({ label: s.title ?? s.project, description: s.project, detail: `${ago(now - s.mtime)} · ${s.cwd}`, session: s })),
      { title: 'Resume a Claude Code session', placeHolder: 'Recent sessions, newest first', matchOnDescription: true, matchOnDetail: true },
    );
    if (pick) this.resume(pick.session);
  }

  /** The page asked for a session's terminal: show it, or offer to resume the session in a new one. */
  async openFor(sid: string): Promise<void> {
    if (!isSessionId(sid) || this.focus(sid)) return;
    const session = (await recentSessions(PROJECTS, RECENT_WINDOW_MS)).find((s) => s.sid === sid);
    if (!session) {
      void vscode.window.showInformationMessage('Bullpen: this session was not started from Bullpen and is not in the last two weeks, so there is no terminal to show.');
      return;
    }
    const answer = await vscode.window.showWarningMessage(
      `This session was not started from Bullpen, so its terminal cannot be found. Resume it in a new terminal? If it is still open somewhere else, you will have two copies.`,
      { modal: true, detail: `Session: ${session.title ?? session.project}\nFolder: ${session.cwd}` },
      'Resume here',
    );
    if (answer === 'Resume here') this.resume(session);
  }

  private resume(s: RecentSession): void {
    if (!isDirectory(s.cwd)) {
      void vscode.window.showErrorMessage(`Bullpen: the session's folder no longer exists (${s.cwd}).`);
      return;
    }
    this.start(s.cwd, 'resume', s.sid, `Claude · ${s.title ?? s.project}`);
  }

  private start(cwd: string, kind: 'new' | 'resume', sid: string, name: string): void {
    let spec: TerminalSpec;
    try {
      spec = launchSpec(kind, sid);
    } catch (e: unknown) {
      void vscode.window.showErrorMessage(e instanceof Error ? e.message : String(e));
      return;
    }
    const term = vscode.window.createTerminal({
      name: name.slice(0, 60),
      cwd,
      shellPath: spec.shellPath,
      shellArgs: [...spec.shellArgs],
      env: spec.env ? { ...spec.env } : undefined,
      iconPath: new vscode.ThemeIcon('hubot'),
    });
    this.terminals.set(sid, term);
    this.changed.fire();
    term.show(false);
  }

  private async pickFolder(): Promise<string | null> {
    const folders = vscode.workspace.workspaceFolders ?? [];
    const browse = { label: '$(folder-opened) Choose a folder…', path: '' };
    const items = [...folders.map((f) => ({ label: f.name, description: f.uri.fsPath, path: f.uri.fsPath })), browse];
    const pick = items.length === 1 ? browse : await vscode.window.showQuickPick(items, { title: 'New Claude Code agent', placeHolder: 'Where should it work?' });
    if (!pick) return null;
    if (pick.path) return pick.path;
    const chosen = await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, canSelectMany: false, openLabel: 'Start agent here' });
    return chosen?.[0]?.fsPath ?? null;
  }
}
