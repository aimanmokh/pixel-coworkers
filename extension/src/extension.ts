import { randomBytes } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import * as vscode from 'vscode';
import { installHooks, loadSecret, uninstallHooks } from '../../src/server/hooks';
import { startServer, type RunningServer } from '../../src/server/server';
import { LiveSource, ReplaySource } from '../../src/server/sources';
import { workspaceFilter } from '../../src/server/workspace';
import { pageRequest } from '../../src/server/launch';
import { AgentTerminals } from './agents';
import { dismissTip, openUseTerminalSetting, tipDismissed } from './claude-panel';
import { tipVisible } from '../../src/server/panel-paste';

/** Runs the Bullpen server inside the editor and shows the office in a panel. */

const PORT_TRIES = 5;
let running: Promise<RunningServer> | null = null;
let panel: vscode.WebviewPanel | null = null;
let demo: Promise<RunningServer> | null = null;
let demoPanel: vscode.WebviewPanel | null = null;
/** The port the live server ended up on (hooks must point at it). */
let livePort = 0;

async function boot(context: vscode.ExtensionContext): Promise<RunningServer> {
  const base = vscode.workspace.getConfiguration('bullpen').get<number>('port', 4317);
  const hookSecret = await loadSecret(false);
  const webRoot = join(context.extensionPath, 'web');
  let lastError: unknown = null;
  for (let i = 0; i < PORT_TRIES; i++) {
    try {
      const source = new LiveSource(join(homedir(), '.claude', 'projects'), undefined, sessionFilter());
      const project = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
      const server = await startServer({ port: base + i, webRoot, source, hookSecret, reloadSecret: () => loadSecret(false), ...(project ? { project } : {}) });
      livePort = base + i;
      if (i > 0) {
        void vscode.window.showInformationMessage(
          `Bullpen: port ${base} was busy, using ${base + i}. Instant "needs you" hooks only work on ${base}.`,
        );
      }
      return server;
    } catch (e: unknown) {
      lastError = e;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Could not start the Bullpen server');
}

/** The folder with links resolved (symlinks, junctions), since Claude Code records the real path. */
function realFolder(path: string): string {
  try {
    return realpathSync.native(path);
  } catch {
    return path;
  }
}

/** "workspace": only sessions started in the folders open in this window (or below them). */
function sessionFilter(): ((path: string, cwd: string | null) => boolean) | undefined {
  if (vscode.workspace.getConfiguration('bullpen').get<string>('sessions', 'all') !== 'workspace') return undefined;
  const folders = (vscode.workspace.workspaceFolders ?? []).map((f) => f.uri.fsPath);
  return workspaceFilter([...folders, ...folders.map(realFolder)]);
}

function ensureServer(context: vscode.ExtensionContext): Promise<RunningServer> {
  running ??= boot(context).catch((e: unknown) => {
    running = null;
    throw e;
  });
  return running;
}

/**
 * The office page, loaded straight into the webview (no iframe: editors differ in
 * which frame ancestors they use). Assets come from the extension folder and the
 * page talks to the local server over a token-protected WebSocket.
 */
function html(context: vscode.ExtensionContext, webview: vscode.Webview, serverUrl: string, editor = false): string {
  const url = new URL(serverUrl);
  const ws = `ws://${url.host}/ws?token=${url.searchParams.get('token') ?? ''}`;
  const nonce = randomBytes(16).toString('base64');
  const assets = webview.asWebviewUri(vscode.Uri.joinPath(context.extensionUri, 'web', 'assets')).toString();
  const csp = [
    "default-src 'none'",
    `img-src ${webview.cspSource} data:`,
    `style-src ${webview.cspSource} 'unsafe-inline'`,
    `font-src ${webview.cspSource}`,
    `script-src ${webview.cspSource} 'nonce-${nonce}'`,
    `connect-src ws://${url.host} http://${url.host}`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  const welcome = editor ? welcomeFlags() : {};
  const head = `<meta http-equiv="Content-Security-Policy" content="${csp}">
    <script nonce="${nonce}">window.__BULLPEN__ = ${JSON.stringify({ ws, editor, launched: editor ? (agents?.launched() ?? []) : [], ...welcome })};</script>`;
  return readFileSync(join(context.extensionPath, 'web', 'index.html'), 'utf8')
    .replace(/ crossorigin/g, '')
    .replace(/\.\/assets\//g, `${assets}/`)
    .replace('<head>', `<head>\n    ${head}`);
}

function webviewOptions(context: vscode.ExtensionContext): vscode.WebviewOptions {
  return { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'web')] };
}

/** The office as a tab in the bottom panel, next to Terminal. */
let agents: AgentTerminals | null = null;
/** Office pages that are open (the view, the editor tab), for "Bullpen: Show Welcome". */
const pages = new Set<vscode.Webview>();
/** "Show Welcome" ran before an office page was there: the next page opens with it. */
let welcomeAsked = false;
const WELCOME_SEEN = 'bullpen.welcomeSeen';

/** What the page needs to know about the first-run welcome (kept in globalState, across windows). */
function welcomeFlags(): { welcomeSeen: boolean; showWelcome?: true } {
  const seen = tips?.get<boolean>(WELCOME_SEEN) === true;
  if (!welcomeAsked) return { welcomeSeen: seen };
  welcomeAsked = false;
  return { welcomeSeen: seen, showWelcome: true };
}

/** Reopen the welcome in the open office pages, or in the next one to open. */
async function showWelcome(): Promise<void> {
  if (pages.size === 0) welcomeAsked = true;
  await vscode.commands.executeCommand('bullpen.office.focus');
  for (const page of pages) void page.postMessage({ type: 'showWelcome' });
}
/** Where the talk box's dismissed tip is remembered (the extension's globalState). */
let tips: vscode.Memento | null = null;

/**
 * Requests from the office page: start an agent, show a session's terminal, say where a session
 * runs, or pass on the boss's words (typed only into the terminal running that session, or pasted
 * into the Claude chat panel for the user to send); open Claude Code's Use Terminal setting or
 * dismiss the tip about it. Anything else is dropped. The page is kept told which sessions Bullpen launched.
 */
function listen(webview: vscode.Webview): vscode.Disposable {
  const asked = webview.onDidReceiveMessage((msg: unknown) => {
    const req = pageRequest(msg);
    if (!req || !agents) return;
    if (req.type === 'welcomeSeen') void tips?.update(WELCOME_SEEN, true);
    else if (req.type === 'newAgent') void agents.newAgent();
    else if (req.type === 'openSetting') openUseTerminalSetting();
    else if (req.type === 'dismissTip') {
      if (tips) dismissTip(tips);
    }
    else if (req.type === 'talk') void agents.talk(req.sid, req.text, req.name);
    else if (req.type === 'reach') void answerReach(webview, agents, req.sid);
    else void agents.openFor(req.sid);
  });
  const told = agents?.onDidChange(() => void webview.postMessage({ type: 'launched', sids: agents?.launched() ?? [] }));
  pages.add(webview);
  return vscode.Disposable.from(asked, ...(told ? [told] : []), { dispose: () => void pages.delete(webview) });
}

/** Tell the page what Enter in the talk box will do for this session (its footer says so). */
async function answerReach(webview: vscode.Webview, terminals: AgentTerminals, sid: string): Promise<void> {
  const { route, panels } = await terminals.reach(sid).catch(() => ({ route: 'copy' as const, panels: 0 }));
  const tip = tipVisible(route, tips ? tipDismissed(tips) : true);
  void webview.postMessage(route === 'paste' ? { type: 'reach', sid, route, panels, tip } : { type: 'reach', sid, route });
}

class OfficeViewProvider implements vscode.WebviewViewProvider {
  constructor(private readonly context: vscode.ExtensionContext) {}

  async resolveWebviewView(view: vscode.WebviewView): Promise<void> {
    view.webview.options = webviewOptions(this.context);
    view.webview.html = loading();
    try {
      const server = await ensureServer(this.context);
      view.webview.html = html(this.context, view.webview, server.url, true);
      const listener = listen(view.webview);
      view.onDidDispose(() => listener.dispose());
    } catch (e: unknown) {
      view.webview.html = loading(`Bullpen could not start: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}

function loading(message = 'Opening the office…'): string {
  const safe = message.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';"><style>body{margin:0;display:grid;place-items:center;height:100vh;background:#14111b;color:#8f87a3;font:12px monospace}</style></head><body>${safe}</body></html>`;
}

async function openPanel(context: vscode.ExtensionContext): Promise<void> {
  try {
    const server = await ensureServer(context);
    if (panel) {
      panel.reveal();
      return;
    }
    panel = vscode.window.createWebviewPanel('bullpen', 'Bullpen', vscode.ViewColumn.Beside, {
      ...webviewOptions(context),
      retainContextWhenHidden: true,
    });
    panel.iconPath = vscode.Uri.joinPath(context.extensionUri, 'icon.png');
    panel.webview.html = html(context, panel.webview, server.url, true);
    const listener = listen(panel.webview);
    panel.onDidDispose(() => listener.dispose());
    panel.onDidDispose(() => (panel = null), null, context.subscriptions);
  } catch (e: unknown) {
    void vscode.window.showErrorMessage(`Bullpen could not start: ${e instanceof Error ? e.message : String(e)}`);
  }
}

async function openInBrowser(context: vscode.ExtensionContext): Promise<void> {
  try {
    const server = await ensureServer(context);
    await vscode.env.openExternal(vscode.Uri.parse(server.url));
  } catch (e: unknown) {
    void vscode.window.showErrorMessage(`Bullpen could not start: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** Closing the demo tab shuts its replay server down too. */
function stopDemo(): void {
  demoPanel = null;
  void demo?.then((s) => s.close(), () => undefined);
  demo = null;
}

/** A replay of the bundled demo in its own tab, so you can see the office without a live session. */
async function playDemo(context: vscode.ExtensionContext): Promise<void> {
  try {
    demo ??= startServer({
      port: 0,
      webRoot: join(context.extensionPath, 'web'),
      source: new ReplaySource(join(context.extensionPath, 'web', 'demo.jsonl'), 1),
      hookSecret: null,
    });
    const server = await demo;
    if (demoPanel) return demoPanel.reveal();
    demoPanel = vscode.window.createWebviewPanel('bullpenDemo', 'Bullpen demo', vscode.ViewColumn.Active, { ...webviewOptions(context), retainContextWhenHidden: true });
    demoPanel.iconPath = vscode.Uri.joinPath(context.extensionUri, 'icon.png');
    demoPanel.webview.html = html(context, demoPanel.webview, server.url);
    demoPanel.onDidDispose(() => stopDemo(), null, context.subscriptions);
  } catch (e: unknown) {
    demo = null;
    void vscode.window.showErrorMessage(`Bullpen demo could not start: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** Add or remove the optional Bullpen hooks in ~/.claude/settings.json, after asking. */
async function hooks(context: vscode.ExtensionContext, install: boolean): Promise<void> {
  const question = install
    ? 'Add two notice-only hooks (Notification, SessionEnd) to ~/.claude/settings.json so Bullpen knows instantly when an agent needs you and when a session closes? They cannot approve or block anything. Your settings are backed up first.'
    : 'Remove the Bullpen hooks from ~/.claude/settings.json?';
  const answer = await vscode.window.showWarningMessage(question, { modal: true }, install ? 'Add hooks' : 'Remove hooks');
  if (!answer) return;
  try {
    if (install) await ensureServer(context);
    const message = install ? await installHooks(livePort || vscode.workspace.getConfiguration('bullpen').get<number>('port', 4317)) : await uninstallHooks();
    void vscode.window.showInformationMessage(`Bullpen: ${message}`);
  } catch (e: unknown) {
    void vscode.window.showErrorMessage(`Bullpen: ${e instanceof Error ? e.message : String(e)}`);
  }
}

export function activate(context: vscode.ExtensionContext): void {
  agents = new AgentTerminals();
  tips = context.globalState;
  context.subscriptions.push(
    agents,
    vscode.commands.registerCommand('bullpen.newAgent', () => agents?.newAgent()),
    vscode.commands.registerCommand('bullpen.resumeSession', () => agents?.resumeRecent()),
    vscode.window.registerWebviewViewProvider('bullpen.office', new OfficeViewProvider(context), {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.commands.registerCommand('bullpen.open', () => vscode.commands.executeCommand('bullpen.office.focus')),
    vscode.commands.registerCommand('bullpen.openEditor', () => openPanel(context)),
    vscode.commands.registerCommand('bullpen.openInBrowser', () => openInBrowser(context)),
    vscode.commands.registerCommand('bullpen.playDemo', () => playDemo(context)),
    vscode.commands.registerCommand('bullpen.showWelcome', () => showWelcome()),
    vscode.commands.registerCommand('bullpen.installHooks', () => hooks(context, true)),
    vscode.commands.registerCommand('bullpen.uninstallHooks', () => hooks(context, false)),
    { dispose: () => void running?.then((s) => s.close()) },
    { dispose: () => void demo?.then((s) => s.close()) },
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('bullpen.sessions')) void offerReload();
    }),
  );
}

async function offerReload(): Promise<void> {
  const pick = await vscode.window.showInformationMessage('Bullpen: reload the window to apply the new session filter.', 'Reload');
  if (pick === 'Reload') await vscode.commands.executeCommand('workbench.action.reloadWindow');
}

export function deactivate(): void {
  void running?.then((s) => s.close());
  running = null;
  stopDemo();
}
