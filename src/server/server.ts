import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';
import type { ServerMessage } from '../core/types';
import type { EventSource } from './sources';

const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'self'; connect-src 'self' ws://127.0.0.1:* ws://localhost:*; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'",
};

export interface RunningServer {
  readonly url: string;
  close(): void;
}

export interface ServerOptions {
  readonly port: number;
  readonly webRoot: string;
  readonly source: EventSource;
}

/** Local-only server: static UI plus a token-protected WebSocket event stream. */
export function startServer(opts: ServerOptions): Promise<RunningServer> {
  const token = randomBytes(12).toString('hex');
  const root = resolve(opts.webRoot);
  const http = createServer((req, res) => void serveStatic(root, req, res));
  const wss = new WebSocketServer({ noServer: true });
  const allowedOrigins = new Set([
    `http://127.0.0.1:${opts.port}`,
    `http://localhost:${opts.port}`,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]);

  http.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const originOk = allowedOrigins.has(req.headers.origin ?? '');
    if (url.pathname !== '/ws' || url.searchParams.get('token') !== token || !originOk) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      send(ws, { type: 'hello', mode: opts.source.mode, sessions: opts.source.sessions() });
    });
  });

  opts.source.start((event) => {
    const msg: ServerMessage = { type: 'event', event };
    wss.clients.forEach((ws) => send(ws, msg));
  });

  return listen(http, opts.port).then(() => ({
    url: `http://127.0.0.1:${opts.port}/?token=${token}`,
    close: () => {
      opts.source.stop();
      wss.close();
      http.close();
    },
  }));
}

function send(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function listen(http: Server, port: number): Promise<void> {
  return new Promise((ok, fail) => {
    http.once('error', fail);
    http.listen(port, '127.0.0.1', () => ok());
  });
}

async function serveStatic(root: string, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  const rel = pathname === '/' ? 'index.html' : normalize(pathname).replace(/^[\\/]+/, '');
  const file = resolve(join(root, rel));
  if (file !== root && !file.startsWith(root + sep)) return reply(res, 403, 'Forbidden');
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', ...SECURITY_HEADERS });
    res.end(body);
  } catch {
    const hint = rel === 'index.html' ? 'UI not built yet. Run: npm run build' : 'Not found';
    reply(res, 404, hint);
  }
}

function reply(res: ServerResponse, status: number, text: string): void {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS });
  res.end(text);
}
