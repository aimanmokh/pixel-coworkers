import * as vscode from 'vscode';
import {
  outcomeMessage,
  pasteIntoPanel,
  TIP_DISMISSED_KEY,
  USE_TERMINAL_SETTING,
  type FocusState,
  type PasteDeps,
} from '../../src/server/panel-paste';

/**
 * Editor glue for sessions in the Claude Code chat panel. The decisions (when to paste, when to
 * stop at copying, when to restore the clipboard, why focus is judged the way it is) live in
 * src/server/panel-paste.ts; this only reads VS Code's state and runs its commands. The message
 * text is never logged or shown.
 */

/** Notes whether a text editor or terminal became active while a paste was being prepared. */
function watchFocus(): { readonly disturbed: () => boolean; readonly dispose: () => void } {
  let disturbed = false;
  const subs = [
    vscode.window.onDidChangeActiveTextEditor((e) => {
      if (e) disturbed = true;
    }),
    vscode.window.onDidChangeActiveTerminal(() => {
      disturbed = true;
    }),
  ];
  return { disturbed: () => disturbed, dispose: () => subs.forEach((s) => s.dispose()) };
}

function focusState(disturbed: boolean): FocusState {
  const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
  return {
    windowFocused: vscode.window.state.focused,
    activeWebview: input instanceof vscode.TabInputWebview ? input.viewType : null,
    textEditorActive: vscode.window.activeTextEditor !== undefined,
    disturbed,
  };
}

function pasteDeps(disturbed: () => boolean): PasteDeps {
  return {
    hasCommand: async (id) => (await vscode.commands.getCommands(true)).includes(id),
    run: (id) => Promise.resolve(vscode.commands.executeCommand(id)),
    readClipboard: () => Promise.resolve(vscode.env.clipboard.readText()),
    writeClipboard: (text) => Promise.resolve(vscode.env.clipboard.writeText(text)),
    useTerminal: () => vscode.workspace.getConfiguration().get<boolean>(USE_TERMINAL_SETTING, false) === true,
    focusState: () => focusState(disturbed()),
    wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    later: (ms, fn) => void setTimeout(() => void fn(), ms),
  };
}

/** Paste the words into the Claude panel's input (or copy them), then say what to do next. */
export async function pasteTalk(text: string): Promise<void> {
  const watch = watchFocus();
  try {
    const outcome = await pasteIntoPanel(text, pasteDeps(watch.disturbed));
    const message = `Pixel Coworkers: ${outcomeMessage(outcome, process.platform === 'darwin')}`;
    void (outcome === 'failed' ? vscode.window.showErrorMessage(message) : vscode.window.showInformationMessage(message));
  } finally {
    watch.dispose();
  }
}

/** Open Settings at Claude Code's Use Terminal option. The query is fixed; the user ticks it. */
export function openUseTerminalSetting(): void {
  void vscode.commands.executeCommand('workbench.action.openSettings', USE_TERMINAL_SETTING);
}

export function tipDismissed(state: vscode.Memento): boolean {
  return state.get<boolean>(TIP_DISMISSED_KEY, false) === true;
}

export function dismissTip(state: vscode.Memento): void {
  void state.update(TIP_DISMISSED_KEY, true);
}
