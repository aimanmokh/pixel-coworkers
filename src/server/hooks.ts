import { randomBytes } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { AgentEvent } from '../core/types';

/**
 * Optional Claude Code hooks: one tells Pixel Coworkers the instant an agent is waiting on you
 * (Notification), one the instant a session closes (SessionEnd). Both are notices only:
 * they cannot approve, deny, block or add context, so Pixel Coworkers can never act on your behalf.
 */

export const HOOK_PATH = '/api/hooks/bullpen';
const MATCHER = 'permission_prompt|agent_needs_input|elicitation_dialog';
const SETTINGS = join(homedir(), '.claude', 'settings.json');
const SECRET_FILE = join(homedir(), '.bullpen', 'hook-secret');

type Handler = Readonly<Record<string, unknown>>;
export interface Group {
  readonly matcher?: string;
  readonly hooks: readonly Handler[];
}
type Hooks = Readonly<Record<string, readonly Group[]>>;
export type Settings = Readonly<Record<string, unknown>> & { readonly hooks?: Hooks };

const isOurs = (h: Handler): boolean => typeof h.url === 'string' && h.url.includes(HOOK_PATH);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function withoutHook(settings: Settings): Settings {
  const entries = Object.entries(settings.hooks ?? {})
    .map(([event, groups]) => {
      if (!Array.isArray(groups)) return [event, groups] as const;
      const kept = groups
        .map((g) => (Array.isArray(g?.hooks) ? { ...g, hooks: g.hooks.filter((h: Handler) => !isOurs(h)) } : g))
        .filter((g) => !Array.isArray(g?.hooks) || g.hooks.length > 0);
      return [event, kept] as const;
    })
    .filter(([, groups]) => groups.length > 0);
  const { hooks: _drop, ...rest } = settings;
  return entries.length > 0 ? { ...rest, hooks: Object.fromEntries(entries) } : rest;
}

export function withHook(settings: Settings, url: string, secret: string): Settings & { readonly hooks: Hooks } {
  const base = withoutHook(settings);
  const ours: Group = {
    matcher: MATCHER,
    hooks: [{ type: 'http', url, timeout: 3, headers: { 'X-Bullpen-Secret': secret } }],
  };
  const ended: Group = { hooks: [{ type: 'http', url, timeout: 3, headers: { 'X-Bullpen-Secret': secret } }] };
  const hooks = base.hooks ?? {};
  return {
    ...base,
    hooks: { ...hooks, Notification: [...(hooks.Notification ?? []), ours], SessionEnd: [...(hooks.SessionEnd ?? []), ended] },
  };
}

const REASONS: Readonly<Record<string, 'permission' | 'input'>> = {
  permission_prompt: 'permission',
  agent_needs_input: 'input',
  elicitation_dialog: 'input',
};

export function hookEventFromBody(body: unknown, ts: number): AgentEvent | null {
  if (!isRecord(body)) return null;
  const session = typeof body.session_id === 'string' ? body.session_id : '';
  if (body.hook_event_name === 'SessionEnd') return session ? { t: 'session_end', sid: session, ts } : null;
  const reason = REASONS[String(body.notification_type)];
  if (!reason || !session) return null;
  const agent = typeof body.agent_id === 'string' ? body.agent_id.replace(/^agent-/, '') : '';
  return { t: 'waiting', sid: agent || session, ts, reason };
}

export async function loadSecret(create: boolean): Promise<string | null> {
  try {
    return (await readFile(SECRET_FILE, 'utf8')).trim() || null;
  } catch {
    if (!create) return null;
    const secret = randomBytes(18).toString('hex');
    await mkdir(join(homedir(), '.bullpen'), { recursive: true });
    await writeFile(SECRET_FILE, secret, { mode: 0o600 });
    return secret;
  }
}

async function readSettings(): Promise<Settings> {
  let raw: string;
  try {
    raw = await readFile(SETTINGS, 'utf8');
  } catch {
    return {};
  }
  return parseSettings(raw, SETTINGS);
}

/** Read settings text, with a clear message (and no changes) when the file is not usable. */
export function parseSettings(raw: string, path: string): Settings {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`${path} is not valid JSON, so Pixel Coworkers left it alone. Please fix it by hand (or restore a backup) and try again.`);
  }
  if (!isRecord(parsed)) throw new Error(`${path} is not a JSON object; not touching it.`);
  return parsed as Settings;
}

const KEEP_BACKUPS = 3;

/** Backup files beyond the newest few, to delete. */
export function staleBackups(names: readonly string[], base: string): string[] {
  const prefix = `${base}.bullpen-backup-`;
  return names
    .filter((n) => n.startsWith(prefix) && /^\d+$/.test(n.slice(prefix.length)))
    .sort((a, b) => Number(b.slice(prefix.length)) - Number(a.slice(prefix.length)))
    .slice(KEEP_BACKUPS);
}

/** Back up, then write atomically (temp file + rename) so a crash never leaves half a settings file. */
async function writeSettings(next: Settings): Promise<string> {
  const dir = join(homedir(), '.claude');
  await mkdir(dir, { recursive: true });
  const target = await realpath(SETTINGS).catch(() => SETTINGS);
  const backup = `${SETTINGS}.bullpen-backup-${Date.now()}`;
  await copyFile(target, backup).catch(() => undefined);
  await replaceFile(target, `${JSON.stringify(next, null, 2)}\n`);
  const names = await readdir(dir).catch(() => [] as string[]);
  await Promise.all(staleBackups(names, 'settings.json').map((n) => rm(join(dir, n), { force: true })));
  return backup;
}

/** Temp file + rename; if the rename is refused (Windows locks), write in place and clean up. */
async function replaceFile(target: string, text: string): Promise<void> {
  const temp = `${target}.bullpen-tmp-${process.pid}`;
  await writeFile(temp, text);
  try {
    await rename(temp, target);
  } catch {
    await rm(temp, { force: true });
    await writeFile(target, text);
  }
}

export async function installHooks(port: number): Promise<string> {
  const secret = await loadSecret(true);
  const backup = await writeSettings(withHook(await readSettings(), `http://127.0.0.1:${port}${HOOK_PATH}`, secret!));
  return `Hook added to ${SETTINGS} (backup: ${backup}). Restart Claude Code sessions to pick it up.`;
}

export async function uninstallHooks(): Promise<string> {
  const current = await readSettings();
  const next = withoutHook(current);
  if (JSON.stringify(next) === JSON.stringify(current)) return `No Pixel Coworkers hook in ${SETTINGS}; nothing changed.`;
  const backup = await writeSettings(next);
  return `Pixel Coworkers hook removed from ${SETTINGS} (backup: ${backup}).`;
}
