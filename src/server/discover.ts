import { open, readdir, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';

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

const TAIL_BYTES = 256 * 1024;

/** Project name from the most recent `cwd` field near the end of the file. */
export async function readProjectName(path: string): Promise<string> {
  try {
    const { size } = await stat(path);
    const length = Math.min(size, TAIL_BYTES);
    const handle = await open(path, 'r');
    try {
      const buf = Buffer.alloc(length);
      await handle.read(buf, 0, length, size - length);
      return projectFromText(buf.toString('utf8')) ?? 'session';
    } finally {
      await handle.close();
    }
  } catch {
    return 'session';
  }
}

export function projectFromText(text: string): string | null {
  const matches = [...text.matchAll(/"cwd":"((?:[^"\\]|\\.)*)"/g)];
  const raw = matches.at(-1)?.[1];
  if (!raw) return null;
  const cwd = raw.replace(/\\\\/g, '\\');
  return cwd.split(/[\\/]/).filter(Boolean).pop() ?? null;
}
