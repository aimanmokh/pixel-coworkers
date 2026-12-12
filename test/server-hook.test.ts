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
