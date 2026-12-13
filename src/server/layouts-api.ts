import { randomBytes } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join, resolve, sep } from 'node:path';
import { DEFAULT_KEY, isLayoutKey } from '../core/layout-doc/project-key';
import { migrateSavedV2 } from '../core/layout-doc/migrate';
import { validateDoc } from '../core/layout-doc/validate';
import type { LayoutDoc } from '../core/layout-doc/types';
import type { ConfigAccess } from './config-api';

/**
 * /api/layouts: one office layout (version 3) per project, plus the global default
 * (docs/EDITOR.md, "Per-project layouts"). Files live in ~/.bullpen/layouts/<key>.json, where the
 * key is projectKey() or "default". Same rules as /api/config: the session token in
 * X-Bullpen-Token, an allowed Origin when one is sent, bodies under 256 KB, a document that passes
 * validateDoc on every write AND every read, atomic writes. Keys are checked against a strict
 * pattern (no dots or slashes) and the resolved path must stay in the folder.
 *
 *   GET    /api/layouts         -> 200 [{ key, name, updated }]  (valid documents only)
 *   GET    /api/layouts/<key>   -> 200 doc | 204 none or invalid | 404 bad key
 *   PUT    /api/layouts/<key>   -> 204 | 400 bad JSON | 404 bad key | 409 too many | 413 too big | 422 invalid
 *   DELETE /api/layouts/<key>   -> 204 (also when there was none)
 */

export const LAYOUTS_PATH = '/api/layouts';
const MAX_BODY = 256 * 1024;
/** How many saved layouts a user may keep; a runaway client cannot fill the disk. */
export const MAX_LAYOUTS = 200;

export interface LayoutSummary {
  readonly key: string;
  readonly name: string;
  /** Last saved, ms since the epoch. */
  readonly updated: number;
}

/** A stored document as read back: version 3 validated, a usable version 2 migrated first. */
export function readStoredLayout(raw: unknown): LayoutDoc | null {
  if (typeof raw === 'object' && raw !== null && (raw as { version?: unknown }).version === 2) {
    const migrated = migrateSavedV2(raw);
    return migrated && !('outdated' in migrated) ? validateDoc(migrated) : null;
  }
  return validateDoc(raw);
}

export class LayoutStore {
  private readonly dir: string;

  /** `configDir` is ~/.bullpen: layouts go in its layouts/ folder; its old layout.json seeds the default. */
  constructor(private readonly configDir: string) {
    this.dir = join(configDir, 'layouts');
  }

  async load(key: string): Promise<LayoutDoc | null> {
    const doc = await this.readJson(this.file(key));
    if (doc !== undefined) return readStoredLayout(doc);
    // No default saved yet: the version 2 layout.json from before per-project layouts, if usable
    return key === DEFAULT_KEY ? readStoredLayout(await this.readJson(join(this.configDir, 'layout.json'))) : null;
  }

  async list(): Promise<LayoutSummary[]> {
    const names = await readdir(this.dir).catch(() => [] as string[]);
    const keys = names.filter((n) => n.endsWith('.json')).map((n) => n.slice(0, -5)).filter(isLayoutKey).slice(0, MAX_LAYOUTS);
    const found = await Promise.all(keys.map(async (key) => {
      const doc = await this.load(key);
      const info = doc ? await stat(this.file(key)).catch(() => null) : null;
      return doc && info ? { key, name: doc.name, updated: Math.round(info.mtimeMs) } : null;
    }));
    return found.filter((s): s is LayoutSummary => s !== null).sort((a, b) => a.key.localeCompare(b.key));
  }

  /** False when the folder is full and this would be a new layout. */
  async save(key: string, doc: LayoutDoc): Promise<boolean> {
    await mkdir(this.dir, { recursive: true });
    const target = this.file(key);
    const exists = await stat(target).then(() => true, () => false);
    if (!exists && (await readdir(this.dir)).filter((n) => n.endsWith('.json')).length >= MAX_LAYOUTS) return false;
    const temp = `${target}.tmp-${process.pid}-${randomBytes(4).toString('hex')}`;
    await writeFile(temp, `${JSON.stringify(doc, null, 2)}\n`);
    try {
      await rename(temp, target);
    } catch (e: unknown) {
      await rm(temp, { force: true });
      throw e;
    }
    return true;
  }

  async remove(key: string): Promise<void> {
    await rm(this.file(key), { force: true });
  }

  /** The key's file; throws if the key is not a layout key or the path would leave the folder. */
  private file(key: string): string {
    const path = resolve(this.dir, `${key}.json`);
    if (!isLayoutKey(key) || !path.startsWith(resolve(this.dir) + sep)) throw new Error('Bad layout key');
    return path;
  }

  /** The file's JSON; undefined when there is no file, null when it is not JSON. */
  private async readJson(path: string): Promise<unknown> {
    let text: string;
    try {
      text = await readFile(path, 'utf8');
    } catch {
      return undefined;
    }
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }
}

export interface LayoutsAccess extends Omit<ConfigAccess, 'onSaved'> {
  /** A layout was saved (doc) or deleted (null): tell the open pages. */
  readonly onLayout: (key: string, doc: LayoutDoc | null) => void;
}

function send(res: ServerResponse, status: number, body?: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

async function readBody(req: IncomingMessage): Promise<string | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) return null;
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** The key in /api/layouts/<key>, '' for the list, null when it is malformed. */
function keyOf(url: string): string | null {
  const path = url.split('?')[0] ?? '';
  if (path === LAYOUTS_PATH || path === `${LAYOUTS_PATH}/`) return '';
  try {
    const key = decodeURIComponent(path.slice(LAYOUTS_PATH.length + 1));
    return isLayoutKey(key) ? key : null;
  } catch {
    return null;
  }
}

export async function handleLayouts(req: IncomingMessage, res: ServerResponse, store: LayoutStore, access: LayoutsAccess): Promise<void> {
  const origin = req.headers.origin;
  if (req.headers['x-bullpen-token'] !== access.token || (origin !== undefined && !access.originOk(origin))) return send(res, 403);
  const key = keyOf(req.url ?? '');
  if (key === null) return send(res, 404);
  if (key === '') return req.method === 'GET' ? send(res, 200, await store.list()) : send(res, 405);
  if (req.method === 'GET') {
    const doc = await store.load(key);
    return doc === null ? send(res, 204) : send(res, 200, doc);
  }
  if (req.method === 'DELETE') {
    await store.remove(key);
    access.onLayout(key, null);
    return send(res, 204);
  }
  if (req.method !== 'PUT') return send(res, 405);
  return putLayout(req, res, store, access, key);
}

async function putLayout(req: IncomingMessage, res: ServerResponse, store: LayoutStore, access: LayoutsAccess, key: string): Promise<void> {
  const raw = await readBody(req);
  if (raw === null) return send(res, 413);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return send(res, 400);
  }
  const doc = validateDoc(parsed);
  if (doc === null) return send(res, 422);
  if (!(await store.save(key, doc))) return send(res, 409);
  access.onLayout(key, doc);
  return send(res, 204);
}
