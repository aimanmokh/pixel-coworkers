import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { startServer, type RunningServer } from '../src/server/server';
import type { EventSource } from '../src/server/sources';

/**
 * The VS Code webview is a different origin (vscode-webview://…) from the local server, so the
 * browser only lets its layout and config calls through when the server answers CORS: the
 * preflight for the token header, and Allow-Origin on the reply. Other origins get nothing.
 */

const idle: EventSource = { mode: 'replay', start: () => undefined, stop: () => undefined, sessions: () => [] };
const WEBVIEW = 'vscode-webview://1abc2def';
let server: RunningServer | null = null;
let dir = '';

afterEach(async () => {
  server?.close();
  server = null;
  if (dir) await rm(dir, { recursive: true, force: true });
});

async function boot(): Promise<{ base: URL; token: string }> {
  dir = await mkdtemp(join(tmpdir(), 'pc-cors-'));
  server = await startServer({ port: 0, webRoot: '.', source: idle, hookSecret: null, configDir: dir });
  const url = new URL(server.url);
  return { base: url, token: url.searchParams.get('token') ?? '' };
}

const preflight = (base: URL, path: string, origin: string): Promise<Response> =>
  fetch(new URL(path, base), {
    method: 'OPTIONS',
    headers: { origin, 'access-control-request-method': 'PUT', 'access-control-request-headers': 'content-type,x-bullpen-token' },
  });

describe('CORS for the VS Code webview', () => {
  for (const path of ['/api/layouts', '/api/layouts/default', '/api/config/layout', '/api/packs']) {
    it(`answers the webview's preflight for ${path}`, async () => {
      const { base } = await boot();
      const res = await preflight(base, path, WEBVIEW);
      expect(res.status).toBe(204);
      expect(res.headers.get('access-control-allow-origin')).toBe(WEBVIEW);
      expect(res.headers.get('access-control-allow-headers')?.toLowerCase()).toContain('x-bullpen-token');
      expect(res.headers.get('access-control-allow-methods')).toContain('PUT');
    });
  }

  it('lets the webview read the reply to a real call', async () => {
    const { base, token } = await boot();
    const res = await fetch(new URL('/api/layouts', base), { headers: { origin: WEBVIEW, 'x-bullpen-token': token } });
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe(WEBVIEW);
    expect(res.headers.get('vary')).toContain('Origin');
  });

  it('gives no CORS headers to other origins', async () => {
    const { base } = await boot();
    const res = await preflight(base, '/api/layouts', 'https://evil.example');
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
    expect(res.status).not.toBe(204);
  });

  it('adds nothing to same-origin calls (no Origin header)', async () => {
    const { base, token } = await boot();
    const res = await fetch(new URL('/api/layouts', base), { headers: { 'x-bullpen-token': token } });
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });
});
