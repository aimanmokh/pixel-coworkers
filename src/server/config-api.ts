import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { CONFIG_NAMES, isConfigName, readConfig, validateConfig, type ConfigName } from '../core/configs';
import '../core/layout-register';

/**
 * /api/config/<name>: read and save the page's documents (the cast, the layout) in one folder.
 * Needs the session token in an X-Bullpen-Token header (a custom header means another site's
 * page would need a CORS preflight, which this server never grants), an allowed Origin when one
 * is sent, a JSON body under 256 KB, and a document that passes its validator.
 */

export const CONFIG_PATH = '/api/config/';
const MAX_BODY = 256 * 1024;

export class ConfigStore {
  constructor(private readonly dir: string) {}

  async load(name: ConfigName): Promise<unknown> {
    try {
      return readConfig(name, JSON.parse(await readFile(this.file(name), 'utf8')));
    } catch {
      return null;
    }
  }

  async loadAll(): Promise<Partial<Record<ConfigName, unknown>>> {
    const docs = await Promise.all(CONFIG_NAMES.map(async (name) => [name, await this.load(name)] as const));
    return Object.fromEntries(docs.filter(([, doc]) => doc !== null));
  }

  async save(name: ConfigName, doc: unknown): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    const temp = `${this.file(name)}.tmp-${process.pid}`;
    await writeFile(temp, `${JSON.stringify(doc, null, 2)}\n`);
    try {
      await rename(temp, this.file(name));
    } catch {
      await rm(temp, { force: true });
      await writeFile(this.file(name), `${JSON.stringify(doc, null, 2)}\n`);
    }
  }

  private file(name: ConfigName): string {
    return join(this.dir, `${name}.json`);
  }
}

export interface ConfigAccess {
  readonly token: string;
  readonly originOk: (origin: string) => boolean;
  readonly onSaved: (name: ConfigName, doc: unknown) => void;
}

function send(res: ServerResponse, status: number, body?: unknown): void {
  const json = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(json);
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

export async function handleConfig(req: IncomingMessage, res: ServerResponse, store: ConfigStore, access: ConfigAccess): Promise<void> {
  const origin = req.headers.origin;
  if (req.headers['x-bullpen-token'] !== access.token || (origin !== undefined && !access.originOk(origin))) return send(res, 403);
  const name = decodeURIComponent((req.url ?? '').slice(CONFIG_PATH.length).split('?')[0] ?? '');
  if (!isConfigName(name)) return send(res, 404);
  if (req.method === 'GET') {
    const doc = await store.load(name);
    return doc === null ? send(res, 204) : send(res, 200, doc);
  }
  if (req.method !== 'PUT') return send(res, 405);
  const raw = await readBody(req);
  if (raw === null) return send(res, 413);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return send(res, 400);
  }
  const doc = validateConfig(name, parsed);
  if (doc === null) return send(res, 422);
  await store.save(name, doc);
  access.onSaved(name, doc);
  return send(res, 204);
}
