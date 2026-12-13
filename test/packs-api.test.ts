import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { startServer, type RunningServer } from '../src/server/server';
import type { EventSource } from '../src/server/sources';
import { validatePack } from '../src/core/sprite-pack';
import { writeSamplePack } from '../scripts/make-sample-pack';

const idle: EventSource = { mode: 'replay', start: () => undefined, stop: () => undefined, sessions: () => [] };
const PNG_MAGIC = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
let server: RunningServer | null = null;
let dir = '';

afterEach(async () => {
  server?.close();
  server = null;
  if (dir) await rm(dir, { recursive: true, force: true });
});

interface Booted {
  readonly base: URL;
  readonly token: string;
  readonly chars: string;
}

async function boot(): Promise<Booted> {
  dir = await mkdtemp(join(tmpdir(), 'bullpen-packs-'));
  const chars = join(dir, 'home', 'characters');
  writeSamplePack(join(chars, 'sample'));
  server = await startServer({ port: 0, webRoot: '.', source: idle, hookSecret: null, configDir: join(dir, 'home') });
  const url = new URL(server.url);
  return { base: url, token: url.searchParams.get('token') ?? '', chars };
}

const get = (b: Booted, path: string, headers: Record<string, string> = {}): Promise<Response> =>
  fetch(new URL(path, b.base), { headers: { 'x-bullpen-token': b.token, ...headers } });

/** A request with the path sent exactly as written (fetch would normalise the dots away). */
function rawGet(b: Booted, path: string): Promise<number> {
  return new Promise((ok, fail) => {
    const req = request({ host: b.base.hostname, port: b.base.port, path, headers: { 'x-bullpen-token': b.token } }, (res) => {
      res.resume();
      ok(res.statusCode ?? 0);
    });
    req.on('error', fail);
    req.end();
  });
}

describe('packs API', () => {
  it('lists installed packs with their licence note', async () => {
    const b = await boot();
    const res = await get(b, '/api/packs');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([{ id: 'sample', name: 'Pixel Coworkers sample', license: expect.stringContaining('Test pack') }]);
  });

  it('lists nothing (not an error) when there is no characters folder', async () => {
    dir = await mkdtemp(join(tmpdir(), 'bullpen-packs-'));
    server = await startServer({ port: 0, webRoot: '.', source: idle, hookSecret: null, configDir: dir });
    const url = new URL(server.url);
    const res = await fetch(new URL('/api/packs', url), { headers: { 'x-bullpen-token': url.searchParams.get('token') ?? '' } });
    expect(await res.json()).toEqual([]);
  });

  it('serves a validated pack.json and the PNG sheets with the right types', async () => {
    const b = await boot();
    const json = await get(b, '/api/packs/sample/pack.json');
    expect(json.status).toBe(200);
    expect(json.headers.get('content-type')).toContain('application/json');
    expect(validatePack(await json.json())).not.toBeNull();
    const png = await get(b, '/api/packs/sample/people.png');
    expect(png.status).toBe(200);
    expect(png.headers.get('content-type')).toBe('image/png');
    expect(png.headers.get('x-content-type-options')).toBe('nosniff');
    expect(Buffer.from(await png.arrayBuffer()).subarray(0, 8)).toEqual(PNG_MAGIC);
  });

  it('needs the token, an allowed origin and GET', async () => {
    const b = await boot();
    expect((await get(b, '/api/packs', { 'x-bullpen-token': 'nope' })).status).toBe(403);
    expect((await fetch(new URL('/api/packs/sample/people.png', b.base))).status).toBe(403);
    expect((await get(b, '/api/packs', { origin: 'https://evil.example' })).status).toBe(403);
    const put = await fetch(new URL('/api/packs/sample/pack.json', b.base), { method: 'PUT', headers: { 'x-bullpen-token': b.token }, body: '{}' });
    expect(put.status).toBe(405);
  });

  it('refuses every path escape', async () => {
    const b = await boot();
    await writeFile(join(dir, 'home', 'cast.json'), '{}');
    const attempts = [
      '/api/packs/../cast.json',
      '/api/packs/sample/../../cast.json',
      '/api/packs/%2e%2e/cast.json',
      '/api/packs/sample/%2e%2e%2f%2e%2e%2fcast.json',
      '/api/packs/sample/..%5c..%5ccast.json',
      '/api/packs/sample/C:%5cWindows%5cwin.ini',
      '/api/packs/%2fetc/passwd',
      '/api/packs//etc/passwd',
      '/api/packs/sample/people.png/x',
      '/api/packs/Sample/people.png',
      '/api/packs/sample/%E0%A4%A',
    ];
    for (const path of attempts) expect([400, 404], path).toContain(await rawGet(b, path));
  });

  it('only serves pack.json and .png files', async () => {
    const b = await boot();
    await writeFile(join(b.chars, 'sample', 'notes.txt'), 'hello');
    await writeFile(join(b.chars, 'sample', 'evil.svg'), '<svg/>');
    expect((await get(b, '/api/packs/sample/notes.txt')).status).toBe(400);
    expect((await get(b, '/api/packs/sample/evil.svg')).status).toBe(400);
    expect((await get(b, '/api/packs/sample/missing.png')).status).toBe(404);
  });

  it('refuses a .png that is not a PNG and an oversized sheet', async () => {
    const b = await boot();
    await writeFile(join(b.chars, 'sample', 'fake.png'), '<html><script>alert(1)</script></html>');
    expect((await get(b, '/api/packs/sample/fake.png')).status).toBe(422);
    await writeFile(join(b.chars, 'sample', 'huge.png'), Buffer.concat([PNG_MAGIC, Buffer.alloc(8 * 1024 * 1024)]));
    expect((await get(b, '/api/packs/sample/huge.png')).status).toBe(413);
  });

  it('refuses an oversized or invalid pack.json and leaves it out of the list', async () => {
    const b = await boot();
    await mkdir(join(b.chars, 'big'));
    await writeFile(join(b.chars, 'big', 'pack.json'), JSON.stringify({ pad: 'x'.repeat(70 * 1024) }));
    await mkdir(join(b.chars, 'broken'));
    await writeFile(join(b.chars, 'broken', 'pack.json'), '{"name": "x"');
    expect((await get(b, '/api/packs/big/pack.json')).status).toBe(413);
    expect((await get(b, '/api/packs/broken/pack.json')).status).toBe(422);
    expect((await (await get(b, '/api/packs')).json()).map((p: { id: string }) => p.id)).toEqual(['sample']);
  });

  it('does not follow a link out of the characters folder', async () => {
    const b = await boot();
    const outside = join(dir, 'outside');
    writeSamplePack(outside);
    try {
      await symlink(outside, join(b.chars, 'linked'), 'junction');
    } catch {
      return; // this machine cannot make links; the realpath check is still covered by the code path
    }
    expect((await get(b, '/api/packs/linked/pack.json')).status).toBe(403);
    expect((await get(b, '/api/packs/linked/people.png')).status).toBe(403);
    expect((await (await get(b, '/api/packs')).json()).map((p: { id: string }) => p.id)).toEqual(['sample']);
  });
});
