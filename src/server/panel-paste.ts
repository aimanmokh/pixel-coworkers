/**
 * Talking to a session in the Claude Code chat panel. A panel is a webview, so nothing can be
 * typed into it the way a terminal takes text; the nearest safe thing is: put the words on the
 * clipboard, focus the panel's input with the Claude Code extension's own "Focus input" command,
 * paste with the editor's paste command (which VS Code routes to a focused webview), and put the
 * user's clipboard back. The user presses Enter. Nothing here presses keys.
 *
 * Why the focus check looks like this: VS Code gives extensions no way to ask which element has
 * keyboard focus, and context keys such as activeWebviewPanelId cannot be read. What can be read
 * is the window's focus (window.state.focused), the active editor tab (tabGroups, whose input is a
 * TabInputWebview with the panel's view type), whether a text editor is the active editor, and
 * events when the active text editor or terminal changes. The paste command only reaches a
 * webview when that webview is the active editor and focused, so we require: the window is
 * focused, the active tab is the Claude panel, no text editor is active, and neither a text editor
 * nor a terminal became active while we worked. The request comes from a key press in Pixel Coworkers'
 * own webview, so focus started there, not in an editor or terminal. Anything short of that
 * (Claude in the side bar, which tabs cannot show; another tab active) stops after focusing and
 * leaves the words on the clipboard for the user to paste.
 */

export const FOCUS_COMMAND = 'claude-vscode.focus';
export const PASTE_COMMAND = 'editor.action.clipboardPasteAction';
export const USE_TERMINAL_SETTING = 'claudeCode.useTerminal';
export const TIP_DISMISSED_KEY = 'bullpen.useTerminalTip.dismissed';
const PANEL_VIEW_TYPE = 'claudeVSCodePanel';
/** Time for the focus command's effects (tab switch, webview focus) to land. */
export const SETTLE_MS = 150;
export const RESTORE_MS = 1500;

export interface FocusState {
  readonly windowFocused: boolean;
  /** The active editor tab's webview view type, or null when it is not a webview. */
  readonly activeWebview: string | null;
  readonly textEditorActive: boolean;
  /** A text editor or terminal became active while pasting was being prepared. */
  readonly disturbed: boolean;
}

export function isClaudePanelView(viewType: string | null): boolean {
  return viewType === PANEL_VIEW_TYPE || viewType === `mainThreadWebview-${PANEL_VIEW_TYPE}`;
}

export function focusConfirmed(s: FocusState): boolean {
  return s.windowFocused && isClaudePanelView(s.activeWebview) && !s.textEditorActive && !s.disturbed;
}

/** What to write back once the paste is done: the saved text, unless the user has copied since. */
export function clipboardToRestore(saved: string | null, sent: string, current: string): string | null {
  if (saved === null || saved === sent || current !== sent) return null;
  return saved;
}

export interface PasteDeps {
  hasCommand(id: string): Promise<boolean>;
  run(id: string): Promise<unknown>;
  readClipboard(): Promise<string>;
  writeClipboard(text: string): Promise<void>;
  /** claudeCode.useTerminal is on: the panel commands then lead to terminals instead. */
  useTerminal(): boolean;
  focusState(): FocusState;
  wait(ms: number): Promise<void>;
  later(ms: number, fn: () => Promise<void> | void): void;
}

/** Pasted; focused but only copied (user pastes); only copied; nothing copied. */
export type PasteOutcome = 'pasted' | 'focused' | 'copied' | 'failed';

export async function pasteIntoPanel(text: string, deps: PasteDeps): Promise<PasteOutcome> {
  const saved = await deps.readClipboard().catch(() => null);
  try {
    await deps.writeClipboard(text);
  } catch {
    return 'failed';
  }
  if (deps.useTerminal() || !(await deps.hasCommand(FOCUS_COMMAND).catch(() => false))) return 'copied';
  try {
    await deps.run(FOCUS_COMMAND);
  } catch {
    return 'copied';
  }
  await deps.wait(SETTLE_MS);
  if (!focusConfirmed(deps.focusState())) return 'focused';
  try {
    await deps.run(PASTE_COMMAND);
  } catch {
    return 'focused';
  }
  if (saved !== null) deps.later(RESTORE_MS, () => restore(deps, saved, text));
  return 'pasted';
}

async function restore(deps: PasteDeps, saved: string, sent: string): Promise<void> {
  const current = await deps.readClipboard().catch(() => null);
  const back = current === null ? null : clipboardToRestore(saved, sent, current);
  if (back !== null) await deps.writeClipboard(back).catch(() => undefined);
}

export function outcomeMessage(outcome: PasteOutcome, mac: boolean): string {
  const paste = mac ? 'Cmd+V' : 'Ctrl+V';
  const messages: Readonly<Record<PasteOutcome, string>> = {
    pasted: 'Pasted into the Claude panel — press Enter to send.',
    focused: `Copied — press ${paste}, then Enter in the Claude panel.`,
    copied: 'Copied — paste it into the Claude panel, then press Enter.',
    failed: 'Could not copy the message to the clipboard.',
  };
  return messages[outcome];
}

/** The "turn on Use Terminal" tip: only for a panel session, until the user dismisses it. */
export function tipVisible(route: 'send' | 'pick' | 'copy' | 'paste', dismissed: boolean): boolean {
  return route === 'paste' && !dismissed;
}
