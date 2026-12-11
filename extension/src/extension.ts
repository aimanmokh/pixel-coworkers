import { homedir } from 'node:os';
import { join } from 'node:path';
import * as vscode from 'vscode';
import { loadSecret } from '../../src/server/hooks';
import { startServer, type RunningServer } from '../../src/server/server';
import { LiveSource } from '../../src/server/sources';

/** Runs the Bullpen server inside the editor and shows the office in a panel. */

const PORT_TRIES = 5;
let running: Promise<RunningServer> | null = null;
let panel: vscode.WebviewPanel | null = null;

async function boot(context: vscode.ExtensionContext): Promise<RunningServer> {
  const base = vscode.workspace.getConfiguration('bullpen').get<number>('port', 4317);
  const hookSecret = await loadSecret(false);
  const webRoot = join(context.extensionPath, 'web');
  let lastError: unknown = null;
  for (let i = 0; i < PORT_TRIES; i++) {
    try {
      const source = new LiveSource(join(homedir(), '.claude', 'projects'));
      const server = await startServer({ port: base + i, webRoot, source, hookSecret });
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

function ensureServer(context: vscode.ExtensionContext): Promise<RunningServer> {
  running ??= boot(context).catch((e: unknown) => {
    running = null;
    throw e;
  });
  return running;
}

function html(url: string, cspSource: string): string {
  const origin = new URL(url).origin;
  return `<!doctype html>
<html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src ${origin}; style-src ${cspSource} 'unsafe-inline';">
<style>html,body,iframe{margin:0;padding:0;border:0;width:100%;height:100%;overflow:hidden;background:#14111b}</style>
</head><body><iframe src="${url}" title="Bullpen office"></iframe></body></html>`;
}

async function openPanel(context: vscode.ExtensionContext): Promise<void> {
  try {
    const server = await ensureServer(context);
    if (panel) {
      panel.reveal();
      return;
    }
    panel = vscode.window.createWebviewPanel('bullpen', 'Bullpen', vscode.ViewColumn.Beside, {
      enableScripts: false,
      retainContextWhenHidden: true,
    });
    panel.iconPath = vscode.Uri.joinPath(context.extensionUri, 'icon.png');
    panel.webview.html = html(server.url, panel.webview.cspSource);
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

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('bullpen.open', () => openPanel(context)),
    vscode.commands.registerCommand('bullpen.openInBrowser', () => openInBrowser(context)),
    { dispose: () => void running?.then((s) => s.close()) },
  );
}

export function deactivate(): void {
  void running?.then((s) => s.close());
  running = null;
}
