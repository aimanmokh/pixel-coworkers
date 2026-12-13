import { randomBytes } from 'node:crypto';
import { projectOfFolder } from './project-of';
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';
import type { AgentEvent, ServerMessage } from '../core/types';
import { HOOK_PATH, hookEventFromBody } from './hooks';
import { CONFIG_PATH, ConfigStore, handleConfig, type ConfigAccess } from './config-api';
import { handleLayouts, LAYOUTS_PATH, LayoutStore, type LayoutsAccess } from './layouts-api';
import { homedir } from 'node:os';
import { handlePacks, PACKS_PATH, PackStore } from './packs-api';
import { applyCors } from './cors';
import type { EventSource } from './sources';

const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.webm': 'audio/webm',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'self'; connect-src 'self' ws://127.0.0.1:* ws://localhost:*; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'self' vscode-webview:",
};

export interface RunningServer {
  readonly url: string;
  close(): void;
}

export interface ServerOptions {
  readonly port: number;
  readonly webRoot: string;
  readonly source: EventSource;
  /** Shared secret expected on hook POSTs; null disables the hook endpoint. */
  readonly hookSecret: string | null;
  /** Where the page's saved documents live (default ~/.bullpen). */
  readonly configDir?: string;
  /** Re-reads the secret while it is still null, so a hook installed after startup works. */
  readonly reloadSecret?: () => Promise<string | null>;
  /** The workspace folder this server is for (its layout is shown first): the extension's first folder, the CLI's --project. */
  readonly project?: string;
}

const MAX_HOOK_BODY = 64 * 1024;

/** Local-only server: static UI plus a token-protected WebSocket event stream. */
export function startServer(opts: ServerOptions): Promise<RunningServer> {
  const token = randomBytes(12).toString('hex');
  const project = opts.project ? projectOfFolder(opts.project) : undefined;
  let secret = opts.hookSecret;
  const currentSecret = async (): Promise<string | null> => (secret ??= (await opts.reloadSecret?.()) ?? null);
  const root = resolve(opts.webRoot);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  const broadcast = (event: AgentEvent): void => {
    const msg: ServerMessage = { type: 'event', event };
    wss.clients.forEach((ws) => send(ws, msg));
  };
  const configDir = opts.configDir ?? join(homedir(), '.bullpen');
  const store = new ConfigStore(configDir);
  const packs = new PackStore(join(configDir, 'characters'));
  const originOk = (origin: string): boolean => allowedOrigins.has(origin) || origin.startsWith('vscode-webview://');
  const configAccess: ConfigAccess = {
    token,
    originOk,
    onSaved: (name, doc) => wss.clients.forEach((ws) => send(ws, { type: 'config', name, doc })),
  };
  const layouts = new LayoutStore(configDir);
  const layoutsAccess: LayoutsAccess = { token, originOk, onLayout: (key, doc) => wss.clients.forEach((ws) => send(ws, { type: 'layout', key, doc })) };
  const http = createServer((req, res) => {
    const url = req.url ?? '';
    const api = url.startsWith(CONFIG_PATH) || url.startsWith(LAYOUTS_PATH) || url.startsWith(PACKS_PATH);
    if (api && applyCors(req, res, originOk)) return;
    const handled = url.startsWith(HOOK_PATH)
      ? receiveHook(req, res, currentSecret, broadcast)
      : url.startsWith(CONFIG_PATH)
        ? handleConfig(req, res, store, configAccess)
        : url === LAYOUTS_PATH || url.startsWith(`${LAYOUTS_PATH}/`) || url.startsWith(`${LAYOUTS_PATH}?`)
          ? handleLayouts(req, res, layouts, layoutsAccess)
          : url === PACKS_PATH || url.startsWith(`${PACKS_PATH}/`) || url.startsWith(`${PACKS_PATH}?`)
          ? handlePacks(req, res, packs, configAccess)
          : serveStatic(root, req, res);
    handled.catch(() => reply(res, 500, 'Server error'));
  });
  http.on('clientError', (_err, socket) => socket.destroy());
  const allowedOrigins = new Set(['http://localhost:5173', 'http://127.0.0.1:5173']);

  http.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const origin = req.headers.origin ?? '';
    if (url.pathname !== '/ws' || url.searchParams.get('token') !== token || !originOk(origin)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.on('error', () => ws.terminate());
      void store.loadAll().then((config) => send(ws, { type: 'hello', mode: opts.source.mode, sessions: opts.source.sessions(), config, ...(project ? { project } : {}) }));
    });
  });

  return listen(http, opts.port).then(() => {
    opts.source.start(broadcast);
    const address = http.address();
    const port = typeof address === 'object' && address ? address.port : opts.port;
    allowedOrigins.add(`http://127.0.0.1:${port}`).add(`http://localhost:${port}`);
    return {
      url: `http://127.0.0.1:${port}/?token=${token}`,
      close: () => {
        opts.source.stop();
        wss.close();
        http.close();
      },
    };
  });
}

/**
 * Above this much unsent data a client is behind. Skipping events would leave it silently out of
 * step, so it is cut off instead: it reconnects and resyncs from hello.
 */
const BEHIND_BYTES = 4 * 1024 * 1024;

export function backpressure(buffered: number): 'send' | 'drop' {
  return buffered > BEHIND_BYTES ? 'drop' : 'send';
}

function send(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  const action = msg.type === 'hello' ? 'send' : backpressure(ws.bufferedAmount);
  if (action === 'drop') return ws.terminate();
  ws.send(JSON.stringify(msg));
}

function listen(http: Server, port: number): Promise<void> {
  return new Promise((ok, fail) => {
    http.once('error', fail);
    http.listen(port, '127.0.0.1', () => ok());
  });
}

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/** Notification hook endpoint: loopback only, secret header, no browser origins, tiny bodies, empty reply. */
async function receiveHook(
  req: IncomingMessage,
  res: ServerResponse,
  currentSecret: () => Promise<string | null>,
  emit: (ev: AgentEvent) => void,
): Promise<void> {
  const fromLoopback = LOOPBACK.has(req.socket.remoteAddress ?? '');
  const secret = await currentSecret();
  const authorized = secret !== null && req.headers['x-bullpen-secret'] === secret;
  if (req.method !== 'POST' || !fromLoopback || !authorized || req.headers.origin) return reply(res, 403, 'Forbidden');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_HOOK_BODY) return reply(res, 413, 'Too large');
    chunks.push(chunk as Buffer);
  }
  try {
    const ev = hookEventFromBody(JSON.parse(Buffer.concat(chunks).toString('utf8')), Date.now());
    if (ev) emit(ev);
  } catch {
    return reply(res, 400, 'Bad JSON');
  }
  res.writeHead(204);
  res.end();
}

function decodePath(url: string | undefined): string | null {
  try {
    return decodeURIComponent(new URL(url ?? '/', 'http://x').pathname);
  } catch {
    return null;
  }
}

async function serveStatic(root: string, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const pathname = decodePath(req.url);
  if (pathname === null) return reply(res, 400, 'Bad request');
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
