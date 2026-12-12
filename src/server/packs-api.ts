import { open, readdir, realpath } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join, sep } from 'node:path';
import { isPackName, isSheetFile, MAX_JSON_BYTES, MAX_PACKS, MAX_PNG_BYTES, PACK_JSON, validatePack, type SpritePackDef } from '../core/sprite-pack';

/**
 * /api/packs: read-only access to the character packs in ~/.bullpen/characters (docs/SPRITE-PACKS.md).
 *   GET /api/packs                    installed packs: [{ id, name, license }]
 *   GET /api/packs/<pack>/pack.json   the validated pack description
 *   GET /api/packs/<pack>/<sheet>.png a sheet (PNG bytes only)
 * Same gate as /api/config (token header, allowed Origin). Names are checked against a strict
 * pattern after decoding, and the real path (links resolved) must stay inside the folder.
 */

export const PACKS_PATH = '/api/packs';
const PNG_MAGIC = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export interface PackSummary {
  readonly id: string;
  readonly name: string;
  readonly license: string;
}

/** Why a read failed, as the HTTP status to answer with. */
type ReadFailure = 403 | 404 | 413 | 422;
type ReadResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly status: ReadFailure };
const fail = <T>(status: ReadFailure): ReadResult<T> => ({ ok: false, status });

export class PackStore {
  constructor(private readonly root: string) {}

  async list(): Promise<PackSummary[]> {
    const names = await this.packNames();
    const read = await Promise.all(names.map(async (id) => ({ id, def: await this.readPack(id) })));
    return read.flatMap(({ id, def }) => (def.ok ? [{ id, name: def.value.name, license: def.value.license }] : []));
  }

  async readPack(pack: string): Promise<ReadResult<SpritePackDef>> {
    const raw = await this.readFile(pack, PACK_JSON, MAX_JSON_BYTES);
    if (!raw.ok) return raw;
    try {
      const def = validatePack(JSON.parse(raw.value.toString('utf8')));
      return def ? { ok: true, value: def } : fail(422);
    } catch {
      return fail(422);
    }
  }

  async readSheet(pack: string, file: string): Promise<ReadResult<Buffer>> {
    const raw = await this.readFile(pack, file, MAX_PNG_BYTES);
    if (!raw.ok) return raw;
    return raw.value.subarray(0, 8).equals(PNG_MAGIC) ? raw : fail(422);
  }

  private async packNames(): Promise<string[]> {
    try {
      const entries = await readdir(this.root, { withFileTypes: true });
      return entries.filter((e) => (e.isDirectory() || e.isSymbolicLink()) && isPackName(e.name)).map((e) => e.name).sort().slice(0, MAX_PACKS);
    } catch {
      return [];
    }
  }

  /** The file's real path, or why it may not be read: it must resolve inside the real root. */
  private async locate(pack: string, file: string): Promise<ReadResult<string>> {
    try {
      const root = await realpath(this.root);
      const real = await realpath(join(root, pack, file));
      return real.startsWith(root + sep) ? { ok: true, value: real } : fail(403);
    } catch {
      return fail(404);
    }
  }

  private async readFile(pack: string, file: string, cap: number): Promise<ReadResult<Buffer>> {
    const where = await this.locate(pack, file);
    if (!where.ok) return where;
    let handle;
    try {
      handle = await open(where.value, 'r');
    } catch {
      return fail(404);
    }
    try {
      const info = await handle.stat();
      if (!info.isFile()) return fail(404);
      if (info.size > cap) return fail(413);
      const buf = Buffer.alloc(info.size);
      const { bytesRead } = await handle.read(buf, 0, info.size, 0);
      return { ok: true, value: buf.subarray(0, bytesRead) };
    } finally {
      await handle.close();
    }
  }
}

export interface PacksAccess {
  readonly token: string;
  readonly originOk: (origin: string) => boolean;
}

const BASE_HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } as const;

function sendJson(res: ServerResponse, status: number, body?: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...BASE_HEADERS });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

function sendPng(res: ServerResponse, body: Buffer): void {
  res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': String(body.length), 'Content-Disposition': 'inline', ...BASE_HEADERS });
  res.end(body);
}

/** The path segments after /api/packs, decoded one by one; null when malformed. */
export function packSegments(url: string): string[] | null {
  const path = url.split('?')[0] ?? '';
  if (path !== PACKS_PATH && !path.startsWith(`${PACKS_PATH}/`)) return null;
  const rest = path.slice(PACKS_PATH.length + 1);
  if (rest === '') return [];
  try {
    return rest.split('/').map((s) => decodeURIComponent(s));
  } catch {
    return null;
  }
}

async function serveFile(res: ServerResponse, store: PackStore, pack: string, file: string): Promise<void> {
  if (!isPackName(pack) || (file !== PACK_JSON && !isSheetFile(file))) return sendJson(res, 400);
  if (file === PACK_JSON) {
    const def = await store.readPack(pack);
    return def.ok ? sendJson(res, 200, def.value) : sendJson(res, def.status);
  }
  const sheet = await store.readSheet(pack, file);
  return sheet.ok ? sendPng(res, sheet.value) : sendJson(res, sheet.status);
}

export async function handlePacks(req: IncomingMessage, res: ServerResponse, store: PackStore, access: PacksAccess): Promise<void> {
  const origin = req.headers.origin;
  if (req.headers['x-bullpen-token'] !== access.token || (origin !== undefined && !access.originOk(origin))) return sendJson(res, 403);
  if (req.method !== 'GET') return sendJson(res, 405);
  const parts = packSegments(req.url ?? '');
  if (parts === null) return sendJson(res, 400);
  if (parts.length === 0) return sendJson(res, 200, await store.list());
  if (parts.length !== 2) return sendJson(res, 400);
  return serveFile(res, store, parts[0]!, parts[1]!);
}
