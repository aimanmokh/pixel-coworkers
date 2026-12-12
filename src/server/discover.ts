import { open, readdir, readFile, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { redact } from '../core/redact';

export interface SessionFile {
  readonly path: string;
  readonly sid: string;
  readonly mtime: number;
}

/** Top-level session transcripts: <root>/<project-slug>/<sessionId>.jsonl */
export async function listSessionFiles(root: string): Promise<SessionFile[]> {
  const dirs = await readdir(root, { withFileTypes: true }).catch(() => []);
  const nested = await Promise.all(
    dirs.filter((d) => d.isDirectory()).map((d) => listJsonl(join(root, d.name))),
  );
  return nested.flat();
}

async function listJsonl(dir: string): Promise<SessionFile[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const files = entries.filter((e) => e.isFile() && e.name.endsWith('.jsonl'));
  const stats = await Promise.all(
    files.map(async (f) => {
      const path = join(dir, f.name);
      const s = await stat(path).catch(() => null);
      return s ? { path, sid: basename(f.name, '.jsonl'), mtime: s.mtimeMs } : null;
    }),
  );
  return stats.filter((s): s is SessionFile => s !== null);
}

export interface SubagentFile {
  readonly path: string;
  readonly agentId: string;
  readonly role: string;
  readonly label: string;
  readonly mtime: number;
}

const AGENT_FILE = /^agent-(.+)\.jsonl$/;
const MAX_DEPTH = 3;

/** Subagent transcripts under <sessionDir>/subagents, including Workflow runs. */
export async function listSubagentFiles(sessionDir: string): Promise<SubagentFile[]> {
  return walkAgents(join(sessionDir, 'subagents'), 0);
}

async function walkAgents(dir: string, depth: number): Promise<SubagentFile[]> {
  if (depth > MAX_DEPTH) return [];
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const results = await Promise.all(
    entries.map(async (e): Promise<SubagentFile[]> => {
      const path = join(dir, e.name);
      if (e.isDirectory()) return walkAgents(path, depth + 1);
      const agentId = AGENT_FILE.exec(e.name)?.[1];
      if (!e.isFile() || !agentId) return [];
      const [s, meta] = await Promise.all([stat(path).catch(() => null), readMeta(join(dir, `agent-${agentId}.meta.json`))]);
      return s ? [{ path, agentId, mtime: s.mtimeMs, ...meta }] : [];
    }),
  );
  return results.flat();
}

async function readMeta(path: string): Promise<{ role: string; label: string }> {
  try {
    const data: unknown = JSON.parse(await readFile(path, 'utf8'));
    const rec = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {};
    const text = (v: unknown, fallback: string): string =>
      typeof v === 'string' && v.trim() ? redact(v.trim().slice(0, 80)) : fallback;
    return { role: text(rec.agentType, 'agent'), label: text(rec.description, 'subagent') };
  } catch {
    return { role: 'agent', label: 'subagent' };
  }
}

const TAIL_BYTES = 256 * 1024;

const HEAD_BYTES = 64 * 1024;

export interface SessionInfo {
  readonly project: string;
  readonly title: string | null;
}

export async function readSlice(path: string, from: 'head' | 'tail', bytes: number): Promise<string> {
  const { size } = await stat(path);
  const length = Math.min(size, bytes);
  const handle = await open(path, 'r');
  try {
    const buf = Buffer.alloc(length);
    await handle.read(buf, 0, length, from === 'head' ? 0 : size - length);
    return buf.toString('utf8');
  } finally {
    await handle.close();
  }
}

/** Project = the folder the session started in; title = its latest AI title. */
export async function readSessionInfo(path: string): Promise<SessionInfo> {
  try {
    const [head, tail] = await Promise.all([readSlice(path, 'head', HEAD_BYTES), readSlice(path, 'tail', TAIL_BYTES)]);
    const project = projectFromText(head, 'first') ?? projectFromText(tail, 'last') ?? 'session';
    return { project, title: titleFromText(tail) ?? titleFromText(head) };
  } catch {
    return { project: 'session', title: null };
  }
}

/** Control, format and bidi-override characters out, whitespace runs collapsed: titles come from model output. */
export function plainText(s: string): string {
  return s.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim();
}

export function titleFromText(text: string): string | null {
  const raw = [...text.matchAll(/"aiTitle":"((?:[^"\\]|\\.)*)"/g)].at(-1)?.[1];
  if (!raw) return null;
  try {
    const title = plainText(String(JSON.parse(`"${raw}"`)));
    return title ? redact(title).slice(0, 60) : null;
  } catch {
    return null;
  }
}

export function projectFromText(text: string, which: 'first' | 'last' = 'last'): string | null {
  const matches = [...text.matchAll(/"cwd":"((?:[^"\\]|\\.)*)"/g)];
  const raw = (which === 'first' ? matches[0] : matches.at(-1))?.[1];
  if (!raw) return null;
  const cwd = raw.replace(/\\\\/g, '\\');
  const name = cwd.split(/[\\/]/).filter(Boolean).pop();
  return name ? redact(name).slice(0, 60) : null;
}
