import { cleanTalk } from '../core/talk';
import { listSessionFiles, readSessionInfo, readSlice } from './discover';

import { posix, win32 } from 'node:path';

/**
 * Starting and resuming Claude Code sessions from the editor. The terminal runs the launcher
 * itself (no shell in between), resolved to a full path from PATH so a file planted in the
 * project folder can never stand in for it; arguments are only a flag and a validated session
 * id. The working folder is the terminal's cwd, never typed anywhere.
 */

const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Plain words, paths and flags only: nothing a shell would treat as a separator, pipe or substitution. */
const SAFE_LAUNCHER = /^[\w@./\\:+=-]+(?: [\w@./\\:+=-]+)*$/;
const NETWORK_PATH = /^(?:\\\\|\/\/)/;

export function isSessionId(s: string): boolean {
  return SESSION_ID.test(s);
}

export type LaunchKind = 'new' | 'resume';
export type Platform = 'win32' | 'linux' | 'darwin';

export interface Launcher {
  readonly file: string;
  readonly args: readonly string[];
}

export interface LauncherEnv {
  readonly PATH: string;
  readonly PATHEXT?: string;
  readonly platform: Platform;
  readonly exists: (path: string) => boolean;
}

/** The first word of the launcher setting as a full path, found on PATH (absolute entries only); the rest are arguments. */
export function resolveLauncher(setting: string, env: LauncherEnv): Launcher {
  if (!SAFE_LAUNCHER.test(setting)) throw new Error(`Pixel Coworkers: the claude command setting "${setting}" is not a plain command.`);
  const [first = '', ...args] = setting.split(' ');
  if (first.includes('=')) throw new Error(`Pixel Coworkers: the claude command setting must start with a plain command, not "${first}".`);
  if (NETWORK_PATH.test(first)) throw new Error('Pixel Coworkers: the claude command cannot be on a network path.');
  const path = env.platform === 'win32' ? win32 : posix;
  if (path.isAbsolute(first)) {
    if (!env.exists(first)) throw new Error(`Pixel Coworkers: ${first} not found.`);
    return { file: first, args };
  }
  if (/[\\/]/.test(first)) throw new Error(`Pixel Coworkers: "${first}" is a relative path; use a command name or a full path.`);
  const found = searchPath(first, env);
  if (!found) throw new Error(`Pixel Coworkers: "${first}" not found on PATH. Set bullpen.claudeCommand to its full path.`);
  return { file: found, args };
}

function searchPath(name: string, env: LauncherEnv): string | null {
  const path = env.platform === 'win32' ? win32 : posix;
  const dirs = env.PATH.split(env.platform === 'win32' ? ';' : ':').filter((d) => d && path.isAbsolute(d) && !NETWORK_PATH.test(d));
  const exts = env.platform === 'win32' ? (env.PATHEXT ?? '.EXE;.CMD;.BAT').split(';').filter(Boolean) : [''];
  const names = env.platform === 'win32' && path.extname(name) ? [name] : exts.map((e) => name + e);
  for (const dir of dirs) for (const n of names) if (env.exists(path.join(dir, n))) return path.join(dir, n);
  return null;
}

export interface TerminalSpec {
  readonly shellPath: string;
  readonly shellArgs: readonly string[];
  /** Extra environment for the terminal process. */
  readonly env?: Readonly<Record<string, string>>;
}

/** Characters cmd.exe acts on even inside a quoted path. */
const CMD_SPECIAL = /[&|<>^%"]/;
/**
 * npm's claude.cmd runs a bare `node`, and cmd.exe looks for bare commands in the working folder
 * before PATH: a node.exe planted in the project would run. This turns that lookup off.
 */
const NO_CWD_LOOKUP = { NoDefaultCurrentDirectoryInExePath: '1' } as const;

/** What the terminal runs. Windows .cmd/.bat shims need cmd.exe; everything else runs directly. */
export function terminalSpec(launcher: Launcher, kind: LaunchKind, sid: string, platform: Platform, comspec = 'C:\\Windows\\System32\\cmd.exe'): TerminalSpec {
  if (!isSessionId(sid)) throw new Error('Pixel Coworkers: not a valid session id.');
  const args = [...launcher.args, kind === 'new' ? '--session-id' : '--resume', sid];
  if (platform === 'win32' && /\.(cmd|bat)$/i.test(launcher.file)) {
    if (CMD_SPECIAL.test(launcher.file)) throw new Error(`Pixel Coworkers: cmd.exe cannot safely run ${launcher.file}; set bullpen.claudeCommand to another path.`);
    return { shellPath: comspec, shellArgs: ['/d', '/c', launcher.file, ...args], env: NO_CWD_LOOKUP };
  }
  return { shellPath: launcher.file, shellArgs: args };
}

const HEAD_LINES = 200;

/** The working folder of the first transcript record that has one: absolute, local, no NUL. */
export function cwdFromText(text: string): string | null {
  for (const line of text.split('\n').slice(0, HEAD_LINES)) {
    let rec: unknown;
    try {
      rec = JSON.parse(line);
    } catch {
      continue;
    }
    const cwd = typeof rec === 'object' && rec !== null ? (rec as Record<string, unknown>).cwd : undefined;
    if (typeof cwd === 'string' && cwd) return safeCwd(cwd);
  }
  return null;
}

function safeCwd(cwd: string): string | null {
  if (cwd.includes('\0') || NETWORK_PATH.test(cwd)) return null;
  return win32.isAbsolute(cwd) || posix.isAbsolute(cwd) ? cwd : null;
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
export type PageRequest =
  | { readonly type: 'newAgent' }
  /** The talk box's tip: open Claude Code's Use Terminal setting (a fixed query, nothing from the page). */
  | { readonly type: 'openSetting' }
  /** The talk box's tip: never show it again. */
  | { readonly type: 'dismissTip' }
  /** The Feedback button: open the fixed issue page (core/feedback.ts; no address comes from the page). */
  | { readonly type: 'feedback' }
  /** The first-run welcome was finished or skipped for good: remember it in globalState. */
  | { readonly type: 'welcomeSeen' }
  /** It was closed with "Don't show this again" unticked: show it at the next start, even with a layout saved. */
  | { readonly type: 'welcomeAgain' }
  | { readonly type: 'openTerminal'; readonly sid: string }
  /** Where does this session run? Asked when the talk box opens, so its footer is right. */
  | { readonly type: 'reach'; readonly sid: string }
  /** Words for a session (Walk as Boss, E: talk), already cleaned: see core/talk.ts. The name is only shown in a question. */
  | { readonly type: 'talk'; readonly sid: string; readonly text: string; readonly name?: string };

const MAX_NAME = 60;

/** A person's name for display: plain text on one line, short. */
function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim().slice(0, MAX_NAME);
  return name || null;
}

export function pageRequest(msg: unknown): PageRequest | null {
  if (typeof msg !== 'object' || msg === null) return null;
  const m = msg as Record<string, unknown>;
  if (m.type === 'newAgent' || m.type === 'openSetting' || m.type === 'dismissTip' || m.type === 'feedback' || m.type === 'welcomeSeen' || m.type === 'welcomeAgain') return { type: m.type };
  const sid = typeof m.sid === 'string' && isSessionId(m.sid) ? m.sid : null;
  if (!sid) return null;
  if (m.type === 'openTerminal' || m.type === 'reach') return { type: m.type, sid };
  const text = m.type === 'talk' ? cleanTalk(m.text) : null;
  if (!text) return null;
  const name = cleanName(m.name);
  return name ? { type: 'talk', sid, text, name } : { type: 'talk', sid, text };
}
