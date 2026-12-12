import { listSessionFiles, readSessionInfo, readSlice } from './discover';

/**
 * Starting and resuming Claude Code sessions from the editor. Commands are built only from a
 * validated session id and the user's own launcher setting, never from page or transcript text;
 * the working folder is passed to the terminal as its cwd, not typed into the shell.
 */

const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Plain words, paths and flags only: nothing a shell would treat as a separator, pipe or substitution. */
const SAFE_LAUNCHER = /^[\w@./\\:+=-]+(?: [\w@./\\:+=-]+)*$/;

export function isSessionId(s: string): boolean {
  return SESSION_ID.test(s);
}

export type LaunchKind = 'new' | 'resume';

export function launchCommand(launcher: string, kind: LaunchKind, sid: string): string {
  if (!SAFE_LAUNCHER.test(launcher)) throw new Error(`Bullpen: the claude command setting "${launcher}" is not a plain command.`);
  if (!isSessionId(sid)) throw new Error('Bullpen: not a valid session id.');
  return `${launcher} ${kind === 'new' ? '--session-id' : '--resume'} ${sid}`;
}

/** The working folder recorded in transcript text (the first one found), unescaped. */
export function cwdFromText(text: string): string | null {
  const raw = /"cwd":"((?:[^"\\]|\\.)*)"/.exec(text)?.[1];
  if (!raw) return null;
  try {
    return String(JSON.parse(`"${raw}"`)) || null;
  } catch {
    return null;
  }
}

export interface RecentSession {
  readonly sid: string;
  /** Full working folder: used as the terminal's cwd only, never sent to the page. */
  readonly cwd: string;
  readonly project: string;
  readonly title: string | null;
  readonly mtime: number;
}

const MAX_RECENT = 30;

/** Top-level sessions touched within `windowMs`, newest first. */
export async function recentSessions(root: string, windowMs: number, now = Date.now()): Promise<RecentSession[]> {
  const files = (await listSessionFiles(root))
    .filter((f) => isSessionId(f.sid) && now - f.mtime <= windowMs)
    .sort((a, b) => b.mtime - a.mtime)
    .slice(0, MAX_RECENT);
  const found = await Promise.all(
    files.map(async (f): Promise<RecentSession | null> => {
      const cwd = cwdFromText(await readSlice(f.path, 'head', 64 * 1024).catch(() => ''));
      if (!cwd) return null;
      const { project, title } = await readSessionInfo(f.path);
      return { sid: f.sid, cwd, project, title, mtime: f.mtime };
    }),
  );
  return found.filter((s): s is RecentSession => s !== null);
}

/** Messages the office page (in an editor webview) may send; anything else is ignored. */
export type PageRequest = { readonly type: 'newAgent' } | { readonly type: 'openTerminal'; readonly sid: string };

export function pageRequest(msg: unknown): PageRequest | null {
  if (typeof msg !== 'object' || msg === null) return null;
  const m = msg as Record<string, unknown>;
  if (m.type === 'newAgent') return { type: 'newAgent' };
  if (m.type === 'openTerminal' && typeof m.sid === 'string' && isSessionId(m.sid)) return { type: 'openTerminal', sid: m.sid };
  return null;
}
