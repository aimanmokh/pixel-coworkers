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
  | { readonly type: 'openSetting' }
  | { readonly type: 'dismissTip' }
  | { readonly type: 'feedback' }
  | { readonly type: 'welcomeSeen' }
  | { readonly type: 'welcomeAgain' }
  | { readonly type: 'openTerminal'; readonly sid: string }
  | { readonly type: 'reach'; readonly sid: string }
  | { readonly type: 'talk'; readonly sid: string; readonly text: string; readonly name: string };
export type Editor = (req: EditorRequest) => void;

const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Only real Claude Code sessions (not demo people, not hires) have a terminal to show. */
export function hasTerminal(sid: string, isSubagent: boolean): boolean {
  return !isSubagent && SESSION_ID.test(sid);
}

/** VS Code lets a page acquire its API only once: every caller shares it. */
let acquired: { readonly from: () => VsCodeApi; readonly api: VsCodeApi } | null = null;

/** The editor link, or null in a browser tab or the demo (which the extension marks as not an editor view). */
export function connectEditor(): Editor | null {
  const acquire = (globalThis as { acquireVsCodeApi?: () => VsCodeApi }).acquireVsCodeApi;
  if (!window.__BULLPEN__?.editor || typeof acquire !== 'function') return null;
  if (acquired?.from !== acquire) acquired = { from: acquire, api: acquire() };
  const { api } = acquired;
  return (req) => api.postMessage(req);
}

/** The session ids in a "launched" note from the extension (sessions whose terminal Pixel Coworkers started), or null. */
export function launchedList(msg: unknown): string[] | null {
  if (typeof msg !== 'object' || msg === null) return null;
  const m = msg as Record<string, unknown>;
  if (m.type !== 'launched' || !Array.isArray(m.sids)) return null;
  return m.sids.filter((s): s is string => typeof s === 'string' && SESSION_ID.test(s));
}

/**
 * Sessions whose terminal Pixel Coworkers launched, kept up to date: the extension puts the first list in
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

/** Typed into a terminal, pick a terminal, copy, or paste into the Claude Code chat panel. */
export type ReachRoute = 'send' | 'pick' | 'copy' | 'paste';
export type ReachAnswer =
  | { readonly sid: string; readonly route: Exclude<ReachRoute, 'paste'> }
  /** panels: live chat panels in the window; tip: show the "turn on Use Terminal" tip. */
  | { readonly sid: string; readonly route: 'paste'; readonly panels: number; readonly tip: boolean };
const REACH_ROUTES: ReadonlySet<unknown> = new Set(['send', 'pick', 'copy', 'paste']);
const MAX_PANELS = 99;

function panelCount(v: unknown): number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 ? Math.min(v, MAX_PANELS) : 1;
}

/** The extension's answer to "where does this session run?" (asked when the talk box opens), or null. */
export function reachAnswer(msg: unknown): ReachAnswer | null {
  if (typeof msg !== 'object' || msg === null) return null;
  const m = msg as Record<string, unknown>;
  if (m.type !== 'reach' || typeof m.sid !== 'string' || !SESSION_ID.test(m.sid) || !REACH_ROUTES.has(m.route)) return null;
  if (m.route === 'paste') return { sid: m.sid, route: 'paste', panels: panelCount(m.panels), tip: m.tip === true };
  return { sid: m.sid, route: m.route as Exclude<ReachRoute, 'paste'> };
}

/** Call `on` with each answer the extension posts to the page. */
export function onReach(on: (answer: ReachAnswer) => void): void {
  window.addEventListener('message', (e: MessageEvent<unknown>) => {
    const answer = reachAnswer(e.data);
    if (answer) on(answer);
  });
}
