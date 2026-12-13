import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * CORS for the API. The VS Code webview runs on its own origin (vscode-webview://…), so without
 * these headers the browser refuses its layout, config and pack calls to the local server. Only
 * origins `originOk` accepts get them; the token check in each API still decides what is allowed.
 */

const ALLOW_HEADERS = 'content-type, x-bullpen-token';
const ALLOW_METHODS = 'GET, PUT, POST, DELETE, OPTIONS';

/** Adds the CORS headers for an accepted cross origin. True when it was a preflight and is answered. */
export function applyCors(req: IncomingMessage, res: ServerResponse, originOk: (origin: string) => boolean): boolean {
  const origin = req.headers.origin;
  if (origin === undefined || !originOk(origin)) return false;
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  if (req.method !== 'OPTIONS') return false;
  res.writeHead(204, {
    'Access-Control-Allow-Headers': ALLOW_HEADERS,
    'Access-Control-Allow-Methods': ALLOW_METHODS,
    'Access-Control-Max-Age': '600',
  });
  res.end();
  return true;
}
