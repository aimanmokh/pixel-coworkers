import { randomUUID } from 'node:crypto';
import { statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import * as vscode from 'vscode';
import { terminalText } from '../../src/core/talk';
import { isSessionId, recentSessions, resolveLauncher, terminalSpec, type Platform, type RecentSession, type TerminalSpec } from '../../src/server/launch';
import { pasteTalk } from './claude-panel';
import { folderOf, TerminalFinder } from './terminal-finder';

/**
 * Claude Code sessions started from Pixel Coworkers, each in its own terminal that runs Claude Code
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

const NOT_IN_TERMINAL = "This session isn't in a VS Code terminal — copied, paste it there.";

async function copyTalk(text: string, why: string): Promise<void> {
  try {
    await vscode.env.clipboard.writeText(text);
    void vscode.window.showInformationMessage(`Pixel Coworkers: ${why}`);
  } catch {
    void vscode.window.showErrorMessage('Pixel Coworkers: could not copy the message to the clipboard.');
  }
}

function ago(ms: number): string {
  const mins = Math.round(ms / 60_000);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  return hours < 48 ? `${hours} h ago` : `${Math.round(hours / 24)} days ago`;
}

export interface Reach {
  readonly route: 'send' | 'pick' | 'copy' | 'paste';
  /** Live Claude chat panels in this window (paste only). */
  readonly panels: number;
}

export class AgentTerminals implements vscode.Disposable {
  private readonly terminals = new Map<string, vscode.Terminal>();
  private readonly closing: vscode.Disposable;
  private readonly changed = new vscode.EventEmitter<void>();
  private readonly finder = new TerminalFinder((sid) => this.terminals.get(sid) ?? null);
  /** A Pixel Coworkers terminal opened or closed: the office page is told which sessions it can type into. */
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
    this.finder.dispose();
  }

  /** Sessions whose terminal Pixel Coworkers launched and that are still running. */
  launched(): string[] {
    return [...this.terminals].filter(([, t]) => t.exitStatus === undefined).map(([sid]) => sid);
  }

  /** What Enter in the talk box will do: type into its terminal, ask which one, paste into the Claude panel, or copy. */
  async reach(sid: string): Promise<Reach> {
    const m = await this.finder.find(sid);
    if (m.kind === 'panel') return { route: 'paste', panels: m.panels };
    return { route: m.kind === 'exact' ? 'send' : m.kind === 'choose' ? 'pick' : 'copy', panels: 0 };
  }

  /**
   * Words from the boss in the office, already cleaned (core/talk.ts). Typed into the VS Code
   * terminal running the session, as input to Claude Code (never a command line): one Pixel Coworkers
   * launched, one Claude Code names as the session's, or one the user picks. A session in the
   * Claude Code chat panel gets the words pasted into the panel's input for the user to send
   * (claude-panel.ts). Otherwise copied to the clipboard for the user to paste. Nothing here
   * answers a permission prompt or presses Enter in the panel.
   */
  async talk(sid: string, text: string, name = 'this agent'): Promise<void> {
    const m = await this.finder.find(sid);
    if (m.kind === 'panel') return pasteTalk(text);
    if (m.kind === 'none') return copyTalk(text, m.error ? `Couldn't look for the session's terminal (${m.error}) — copied, paste it there.` : NOT_IN_TERMINAL);
    const term = m.kind === 'exact' ? this.finder.terminal(m.key) : await this.pickTerminal(sid, m.keys, name);
    if (!term) return copyTalk(text, m.kind === 'exact' ? 'Its terminal just closed — copied, paste it into the session.' : 'Not sent — copied instead, paste it into the session.');
    term.sendText(terminalText(text), true);
    term.show(true);
  }

  /** Several terminals run Claude Code and none is known to be this session: the user says which. */
  private async pickTerminal(sid: string, keys: readonly number[], name: string): Promise<vscode.Terminal | null> {
    const items = keys.flatMap((k) => {
      const term = this.finder.terminal(k);
      return term ? [{ label: term.name, description: folderOf(term) ?? '', detail: 'Claude Code is running here', term }] : [];
    });
    if (items.length === 0) return null;
    const pick = await vscode.window.showQuickPick(items, {
      title: `Which terminal is ${name} in?`,
      placeHolder: 'Pixel Coworkers types the message there and remembers your choice while this window is open',
      matchOnDescription: true,
    });
    if (!pick) return null;
    this.finder.remember(sid, pick.term);
    return pick.term;
  }

  /** Bring the session's terminal forward; false when Pixel Coworkers did not start it. */
  focus(sid: string): boolean {
    const term = this.terminals.get(sid);
    if (!term) return false;
    term.show(false);
    return true;
  }

  /** Bring forward a terminal found to be running the session (see TerminalFinder); false if none is certain. */
  private async focusFound(sid: string): Promise<boolean> {
    const m = await this.finder.find(sid);
    const term = m.kind === 'exact' ? this.finder.terminal(m.key) : null;
    term?.show(false);
    return term !== null;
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
      void vscode.window.showInformationMessage('Pixel Coworkers: no Claude Code sessions from the last two weeks to resume.');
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
    if (!isSessionId(sid) || this.focus(sid) || (await this.focusFound(sid))) return;
    const session = (await recentSessions(PROJECTS, RECENT_WINDOW_MS)).find((s) => s.sid === sid);
    if (!session) {
      void vscode.window.showInformationMessage('Pixel Coworkers: this session is not in a VS Code terminal and is not from the last two weeks, so there is no terminal to show.');
      return;
    }
    const answer = await vscode.window.showWarningMessage(
      `Pixel Coworkers could not find this session in a VS Code terminal. Resume it in a new terminal? If it is still open somewhere else, you will have two copies.`,
      { modal: true, detail: `Session: ${session.title ?? session.project}\nFolder: ${session.cwd}` },
      'Resume here',
    );
    if (answer === 'Resume here') this.resume(session);
  }

  private resume(s: RecentSession): void {
    if (!isDirectory(s.cwd)) {
      void vscode.window.showErrorMessage(`Pixel Coworkers: the session's folder no longer exists (${s.cwd}).`);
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
