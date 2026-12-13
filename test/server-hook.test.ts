import { afterEach, describe, expect, it } from 'vitest';
import { HOOK_PATH } from '../src/server/hooks';
import { startServer, type RunningServer } from '../src/server/server';
import type { EventSource } from '../src/server/sources';

const idle: EventSource = { mode: 'replay', start: () => undefined, stop: () => undefined, sessions: () => [] };
let server: RunningServer | null = null;

afterEach(() => {
  server?.close();
  server = null;
});

function post(base: string, secret: string): Promise<Response> {
  return fetch(new URL(HOOK_PATH, base), {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-bullpen-secret': secret },
    body: JSON.stringify({ notification_type: 'permission_prompt', session_id: 's1' }),
  });
}

describe('hook endpoint', () => {
  it('accepts a secret created after the server started', async () => {
    let stored: string | null = null;
    server = await startServer({ port: 0, webRoot: '.', source: idle, hookSecret: null, reloadSecret: async () => stored });
    expect((await post(server.url, 'later')).status).toBe(403);
    stored = 'later';
    expect((await post(server.url, 'later')).status).toBe(204);
    expect((await post(server.url, 'wrong')).status).toBe(403);
  });

  it('rejects everything when no secret exists', async () => {
    server = await startServer({ port: 0, webRoot: '.', source: idle, hookSecret: null });
    expect((await post(server.url, '')).status).toBe(403);
  });
});

describe('websocket origin', () => {
  it('allows the page served from the real port when started on port 0', async () => {
    server = await startServer({ port: 0, webRoot: '.', source: idle, hookSecret: null });
    const url = new URL(server.url);
    const { WebSocket } = await import('ws');
    const ws = new WebSocket(`ws://${url.host}/ws?token=${url.searchParams.get('token')}`, { origin: `http://127.0.0.1:${url.port}` });
    const hello = await new Promise<string>((ok, fail) => {
      ws.once('message', (m) => ok(String(m)));
      ws.once('error', fail);
    });
    ws.close();
    expect(JSON.parse(hello).type).toBe('hello');
  });
});

describe('hello names the workspace project', () => {
  it('sends the project key and folder name, never the path', async () => {
    const { mkdtempSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const dir = mkdtempSync(join(tmpdir(), 'bp-shop-'));
    server = await startServer({ port: 0, webRoot: '.', source: idle, hookSecret: null, configDir: mkdtempSync(join(tmpdir(), 'bp-cfg-')), project: dir });
    const url = new URL(server.url);
    const { WebSocket } = await import('ws');
    const ws = new WebSocket(`ws://${url.host}/ws?token=${url.searchParams.get('token')}`, { origin: `http://127.0.0.1:${url.port}` });
    const hello = await new Promise<string>((ok, fail) => {
      ws.once('message', (m) => ok(String(m)));
      ws.once('error', fail);
    });
    ws.close();
    const msg = JSON.parse(hello);
    expect(msg.project.key).toMatch(/^bp-shop-[a-z0-9]+-[0-9a-z]{11}$/);
    expect(hello).not.toContain(tmpdir().replace(/\\/g, '\\\\'));
  });
});
