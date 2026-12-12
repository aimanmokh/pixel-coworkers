import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { startServer, type RunningServer } from '../src/server/server';
import type { EventSource } from '../src/server/sources';
import { defaultLayout } from '../src/core/layout-file';

const idle: EventSource = { mode: 'replay', start: () => undefined, stop: () => undefined, sessions: () => [] };
const CAST = { version: 1, looks: { 'shop-api': { skin: 2, hair: 'bob', hairColour: 3, outfit: 'hoodie', team: 'teal', extras: ['glasses'] } } };
let server: RunningServer | null = null;
let dir = '';

afterEach(async () => {
  server?.close();
  server = null;
  if (dir) await rm(dir, { recursive: true, force: true });
});

async function boot(): Promise<{ base: URL; token: string }> {
  dir = await mkdtemp(join(tmpdir(), 'bullpen-config-'));
  server = await startServer({ port: 0, webRoot: '.', source: idle, hookSecret: null, configDir: dir });
  const url = new URL(server.url);
  return { base: url, token: url.searchParams.get('token') ?? '' };
}

const put = (base: URL, name: string, body: unknown, headers: Record<string, string>): Promise<Response> =>
  fetch(new URL(`/api/config/${name}`, base), { method: 'PUT', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

describe('config API', () => {
  it('saves a valid document with the token and serves it back', async () => {
    const { base, token } = await boot();
    expect((await put(base, 'cast', CAST, { 'x-bullpen-token': token })).status).toBe(204);
    expect(JSON.parse(await readFile(join(dir, 'cast.json'), 'utf8'))).toEqual(CAST);
    const got = await fetch(new URL('/api/config/cast', base), { headers: { 'x-bullpen-token': token } });
    expect(await got.json()).toEqual(CAST);
  });

  it('refuses without the token, from another origin, unknown names and invalid documents', async () => {
    const { base, token } = await boot();
    expect((await put(base, 'cast', CAST, {})).status).toBe(403);
    expect((await put(base, 'cast', CAST, { 'x-bullpen-token': 'nope' })).status).toBe(403);
    expect((await put(base, 'cast', CAST, { 'x-bullpen-token': token, origin: 'https://evil.example' })).status).toBe(403);
    expect((await put(base, 'secrets', CAST, { 'x-bullpen-token': token })).status).toBe(404);
    expect((await put(base, 'cast', { version: 1, looks: { x: { hair: '<script>' } } }, { 'x-bullpen-token': token })).status).toBe(422);
    expect((await fetch(new URL('/api/config/cast', base))).status).toBe(403);
  });

  it('refuses oversized bodies', async () => {
    const { base, token } = await boot();
    const big = { version: 1, looks: { x: { skin: 1 } }, pad: 'x'.repeat(300 * 1024) };
    expect((await put(base, 'cast', big, { 'x-bullpen-token': token })).status).toBe(413);
  });

  it('ignores a stored file that does not validate', async () => {
    const { base, token } = await boot();
    await writeFile(join(dir, 'cast.json'), '{"version":1,"looks":{"x":{"hair":"<b>"}}}');
    const got = await fetch(new URL('/api/config/cast', base), { headers: { 'x-bullpen-token': token } });
    expect(got.status).toBe(204);
  });

  it('tells connected pages about a saved document', async () => {
    const { base, token } = await boot();
    const { WebSocket } = await import('ws');
    const ws = new WebSocket(`ws://${base.host}/ws?token=${token}`, { origin: `http://127.0.0.1:${base.port}` });
    const messages: { type: string; name?: string }[] = [];
    await new Promise<void>((ok) => ws.once('message', () => ok()));
    ws.on('message', (m) => messages.push(JSON.parse(String(m))));
    await put(base, 'cast', CAST, { 'x-bullpen-token': token });
    await new Promise((r) => setTimeout(r, 100));
    ws.close();
    expect(messages).toContainEqual(expect.objectContaining({ type: 'config', name: 'cast', doc: CAST }));
  });

  it('saves a usable office layout and refuses one that breaks the office', async () => {
    const { base, token } = await boot();
    expect((await put(base, 'layout', defaultLayout(), { 'x-bullpen-token': token })).status).toBe(204);
    const noDesks = { ...defaultLayout(), furniture: defaultLayout().furniture.filter((p) => p.kind !== 'desk' && p.kind !== 'deskBack') };
    expect((await put(base, 'layout', noDesks, { 'x-bullpen-token': token })).status).toBe(422);
  });
});
