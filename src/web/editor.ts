/**
 * The link back to the editor when the office runs inside its webview: ask it to start a new
 * agent or show a session's terminal. In a plain browser tab there is no link, and the buttons
 * that use it stay hidden. The extension checks every request and asks before launching.
 */

interface VsCodeApi {
  postMessage(msg: unknown): void;
}

export type EditorRequest = { readonly type: 'newAgent' } | { readonly type: 'openTerminal'; readonly sid: string };
export type Editor = (req: EditorRequest) => void;

const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Only real Claude Code sessions (not demo people, not hires) have a terminal to show. */
export function hasTerminal(sid: string, isSubagent: boolean): boolean {
  return !isSubagent && SESSION_ID.test(sid);
}

/** The editor link, or null in a browser tab or the demo (which the extension marks as not an editor view). */
export function connectEditor(): Editor | null {
  const acquire = (globalThis as { acquireVsCodeApi?: () => VsCodeApi }).acquireVsCodeApi;
  if (!window.__BULLPEN__?.editor || typeof acquire !== 'function') return null;
  const api = acquire();
  return (req) => api.postMessage(req);
}
