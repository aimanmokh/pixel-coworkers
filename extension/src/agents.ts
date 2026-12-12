import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import * as vscode from 'vscode';
import { isSessionId, launchCommand, recentSessions, type RecentSession } from '../../src/server/launch';

/**
 * Claude Code sessions started from Bullpen, each in its own terminal. A new session gets an id
 * up front (--session-id), so the office knows which terminal belongs to which person. Every
 * launch is the user's own pick in a quick pick or a confirmation; the page can only ask.
 */

const RECENT_WINDOW_MS = 14 * 86_400_000;
const PROJECTS = join(homedir(), '.claude', 'projects');

function launcher(): string {
  return vscode.workspace.getConfiguration('bullpen').get<string>('claudeCommand', 'claude').trim() || 'claude';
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

  constructor() {
    this.closing = vscode.window.onDidCloseTerminal((t) => {
      for (const [sid, term] of this.terminals) if (term === t) this.terminals.delete(sid);
    });
  }

  dispose(): void {
    this.closing.dispose();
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
      `"${session.title ?? session.project}" was not started from Bullpen, so its terminal cannot be found. Resume it in a new terminal? If it is still open somewhere else, you will have two copies.`,
      { modal: true },
      'Resume here',
    );
    if (answer === 'Resume here') this.resume(session);
  }

  private resume(s: RecentSession): void {
    if (!existsSync(s.cwd)) {
      void vscode.window.showErrorMessage(`Bullpen: the session's folder no longer exists (${s.cwd}).`);
      return;
    }
    this.start(s.cwd, 'resume', s.sid, `Claude · ${s.title ?? s.project}`);
  }

  private start(cwd: string, kind: 'new' | 'resume', sid: string, name: string): void {
    let command: string;
    try {
      command = launchCommand(launcher(), kind, sid);
    } catch (e: unknown) {
      void vscode.window.showErrorMessage(e instanceof Error ? e.message : String(e));
      return;
    }
    const term = vscode.window.createTerminal({ name: name.slice(0, 60), cwd, iconPath: new vscode.ThemeIcon('hubot') });
    this.terminals.set(sid, term);
    term.show(false);
    term.sendText(command);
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
