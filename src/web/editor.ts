/**
 * The link back to the editor when the office runs inside its webview: ask it to start a new
 * agent or show a session's terminal. In a plain browser tab there is no link, and the buttons
 * that use it stay hidden. The extension checks every request and asks before launching.
 */

interface VsCodeApi {
  postMessage(msg: unknown): void;
}

export type EditorRequest =
  | { readonly type: 'newAgent' }
  | { readonly type: 'openTerminal'; readonly sid: string }
  | { readonly type: 'talk'; readonly sid: string; readonly text: string };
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

/** The session ids in a "launched" note from the extension (sessions whose terminal Bullpen started), or null. */
export function launchedList(msg: unknown): string[] | null {
  if (typeof msg !== 'object' || msg === null) return null;
  const m = msg as Record<string, unknown>;
  if (m.type !== 'launched' || !Array.isArray(m.sids)) return null;
  return m.sids.filter((s): s is string => typeof s === 'string' && SESSION_ID.test(s));
}

/**
 * Sessions whose terminal Bullpen launched, kept up to date: the extension puts the first list in
 * the page and posts a new one whenever a terminal opens or closes. Empty outside the editor.
 */
export function launchedSessions(): () => ReadonlySet<string> {
  let sids: ReadonlySet<string> = new Set(launchedList({ type: 'launched', sids: window.__BULLPEN__?.launched ?? [] }));
  window.addEventListener('message', (e: MessageEvent<unknown>) => {
    const next = launchedList(e.data);
    if (next) sids = new Set(next);
  });
  return () => sids;
}
