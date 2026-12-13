import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { defaultDoc, projectKey } from '../src/core/layout-doc';
import { defaultLayout } from '../src/core/layout-file';
import { LayoutStore, MAX_LAYOUTS } from '../src/server/layouts-api';
import { startServer, type RunningServer } from '../src/server/server';
import type { EventSource } from '../src/server/sources';

const idle: EventSource = { mode: 'replay', start: () => undefined, stop: () => undefined, sessions: () => [] };
let server: RunningServer | null = null;
let dir = '';

afterEach(async () => {
  server?.close();
  server = null;
  if (dir) await rm(dir, { recursive: true, force: true });
});

async function boot(): Promise<{ base: URL; token: string }> {
  dir = await mkdtemp(join(tmpdir(), 'bullpen-layouts-'));
  server = await startServer({ port: 0, webRoot: '.', source: idle, hookSecret: null, configDir: dir });
  const url = new URL(server.url);
  return { base: url, token: url.searchParams.get('token') ?? '' };
}

const KEY = projectKey({ cwd: '/home/me/shop', name: 'shop' }, false);
const call = (base: URL, path: string, init: RequestInit & { token?: string } = {}): Promise<Response> => {
  const headers: Record<string, string> = { 'content-type': 'application/json', ...(init.token ? { 'x-bullpen-token': init.token } : {}), ...(init.headers as Record<string, string>) };
  return fetch(new URL(path, base), { ...init, headers });
};
const put = (base: URL, key: string, body: unknown, token: string, headers: Record<string, string> = {}): Promise<Response> =>
  call(base, `/api/layouts/${key}`, { method: 'PUT', body: JSON.stringify(body), token, headers });

/** A raw request, so the path is sent exactly as written (fetch would resolve the dots). */
function rawGet(base: URL, path: string, token: string): Promise<number> {
  return new Promise((ok, fail) => {
    const req = request({ host: base.hostname, port: base.port, path, headers: { 'x-bullpen-token': token } }, (res) => {
      res.resume();
      ok(res.statusCode ?? 0);
    });
    req.on('error', fail);
    req.end();
  });
}

describe('per-project layouts API', () => {
  it('saves a project layout, serves it back, lists it and deletes it', async () => {
    const { base, token } = await boot();
    const doc = { ...defaultDoc(), name: 'Shop office' };
    expect((await put(base, KEY, doc, token)).status).toBe(204);
    expect(JSON.parse(await readFile(join(dir, 'layouts', `${KEY}.json`), 'utf8'))).toEqual(doc);
    expect(await (await call(base, `/api/layouts/${KEY}`, { token })).json()).toEqual(doc);
    const list = (await (await call(base, '/api/layouts', { token })).json()) as { key: string; name: string; updated: number }[];
    expect(list).toEqual([{ key: KEY, name: 'Shop office', updated: expect.any(Number) }]);
    expect((await call(base, `/api/layouts/${KEY}`, { method: 'DELETE', token })).status).toBe(204);
    expect((await call(base, `/api/layouts/${KEY}`, { token })).status).toBe(204);
    expect((await call(base, `/api/layouts/${KEY}`, { method: 'DELETE', token })).status).toBe(204);
  });

  it('refuses without the token, with a wrong one and from another origin, for every method', async () => {
    const { base, token } = await boot();
    expect((await put(base, KEY, defaultDoc(), '')).status).toBe(403);
    expect((await put(base, KEY, defaultDoc(), 'nope')).status).toBe(403);
    expect((await put(base, KEY, defaultDoc(), token, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await call(base, '/api/layouts')).status).toBe(403);
    expect((await call(base, `/api/layouts/${KEY}`, { method: 'DELETE' })).status).toBe(403);
    expect((await call(base, `/api/layouts/${KEY}`, { token, headers: { origin: 'null' } })).status).toBe(403);
  });

  it('refuses keys that could leave the folder or are not keys at all', async () => {
    const { base, token } = await boot();
    for (const bad of ['..%2F..%2Fsecrets', '..', 'UPPER', 'a.json', '%2e%2e', 'x%00y', '%E0%A4%A', '-lead', 'a'.repeat(65)]) {
      expect((await put(base, bad, defaultDoc(), token)).status).toBe(404);
    }
    expect(await rawGet(base, '/api/layouts/../config/cast', token)).not.toBe(200);
    expect(await rawGet(base, '/api/layouts/..%5C..%5Cx', token)).toBe(404);
    expect(await readdir(dir)).not.toContain('secrets.json');
  });

  it('refuses oversized bodies, bad JSON, invalid and unusable documents', async () => {
    const { base, token } = await boot();
    expect((await put(base, KEY, { ...defaultDoc(), pad: 'x'.repeat(300 * 1024) }, token)).status).toBe(413);
    expect((await call(base, `/api/layouts/${KEY}`, { method: 'PUT', body: '{nope', token })).status).toBe(400);
    expect((await put(base, KEY, { ...defaultDoc(), version: 4 }, token)).status).toBe(422);
    expect((await put(base, KEY, defaultLayout(), token)).status).toBe(422);
    const noDesks = { ...defaultDoc(), furniture: defaultDoc().furniture.filter((p) => p.kind !== 'desk' && p.kind !== 'deskBack') };
    expect((await put(base, KEY, noDesks, token)).status).toBe(422);
    expect((await call(base, `/api/layouts/${KEY}`, { method: 'POST', body: '{}', token })).status).toBe(405);
    expect((await call(base, '/api/layouts', { method: 'PUT', body: '{}', token })).status).toBe(405);
  });

  it('validates on read: a tampered file is not served and not listed', async () => {
    const { base, token } = await boot();
    await mkdir(join(dir, 'layouts'), { recursive: true });
    await writeFile(join(dir, 'layouts', `${KEY}.json`), JSON.stringify({ ...defaultDoc(), name: '<img src=x onerror=alert(1)>' }));
    await writeFile(join(dir, 'layouts', 'broken.json'), '{not json');
    await writeFile(join(dir, 'layouts', 'Bad.Key.json'), JSON.stringify(defaultDoc()));
    expect((await call(base, `/api/layouts/${KEY}`, { token })).status).toBe(204);
    expect((await call(base, '/api/layouts/broken', { token })).status).toBe(204);
    expect(await (await call(base, '/api/layouts', { token })).json()).toEqual([]);
  });

  it('serves the old version 2 layout.json as the global default, migrated', async () => {
    const { base, token } = await boot();
    await writeFile(join(dir, 'layout.json'), JSON.stringify(defaultLayout()));
    const got = await call(base, '/api/layouts/default', { token });
    expect(got.status).toBe(200);
    expect(await got.json()).toEqual(defaultDoc());
    expect((await call(base, `/api/layouts/${KEY}`, { token })).status).toBe(204);
  });

  it('writes atomically (no temp files left) and tells connected pages', async () => {
    const { base, token } = await boot();
    const { WebSocket } = await import('ws');
    const ws = new WebSocket(`ws://${base.host}/ws?token=${token}`, { origin: `http://127.0.0.1:${base.port}` });
    const messages: { type: string; key?: string; doc?: unknown }[] = [];
    await new Promise<void>((ok) => ws.once('message', () => ok()));
    ws.on('message', (m) => messages.push(JSON.parse(String(m))));
    await Promise.all([put(base, KEY, defaultDoc(), token), put(base, KEY, { ...defaultDoc(), name: 'Second' }, token)]);
    await call(base, `/api/layouts/${KEY}`, { method: 'DELETE', token });
    await new Promise((r) => setTimeout(r, 100));
    ws.close();
    expect(await readdir(join(dir, 'layouts'))).toEqual([]);
    expect(messages).toContainEqual(expect.objectContaining({ type: 'layout', key: KEY, doc: expect.objectContaining({ version: 3 }) }));
    expect(messages).toContainEqual({ type: 'layout', key: KEY, doc: null });
  });
});

describe('the layout store', () => {
  it('caps how many layouts can be kept, but still lets an existing one be saved', async () => {
    dir = await mkdtemp(join(tmpdir(), 'bullpen-layouts-'));
    await mkdir(join(dir, 'layouts'));
    await Promise.all(Array.from({ length: MAX_LAYOUTS }, (_, i) => writeFile(join(dir, 'layouts', `p${i}.json`), '{}')));
    const store = new LayoutStore(dir);
    expect(await store.save('one-more', defaultDoc())).toBe(false);
    expect(await store.save('p1', defaultDoc())).toBe(true);
  });

  it('throws rather than touch a path outside its folder', async () => {
    dir = await mkdtemp(join(tmpdir(), 'bullpen-layouts-'));
    const store = new LayoutStore(dir);
    await expect(store.save('../escape', defaultDoc())).rejects.toThrow();
    await expect(store.remove('..')).rejects.toThrow();
  });
});
