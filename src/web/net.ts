import { isConfigName } from '../core/configs';
import { isLayoutKey } from '../core/layout-doc/project-key';
import type { ServerMessage } from '../core/types';

export type ConnState = 'connecting' | 'open' | 'closed' | 'denied';

const isConfig = (v: object): boolean => 'name' in v && typeof v.name === 'string' && isConfigName(v.name);
/** The document itself is parsed again by whoever uses it; here only its key is checked. */
const isLayout = (v: object): boolean => 'key' in v && isLayoutKey(v.key) && 'doc' in v;

/** Hello, an event, a saved document (cast, layout), or a per-project layout another view saved or deleted. */
export const isMessage = (v: unknown): v is ServerMessage =>
  typeof v === 'object' &&
  v !== null &&
  'type' in v &&
  (v.type === 'hello' || v.type === 'event' || (v.type === 'config' && isConfig(v)) || (v.type === 'layout' && isLayout(v)));

/** Set by the editor extension, which hosts this page in a webview instead of serving it over http. */
declare global {
  interface Window {
    __BULLPEN__?: { readonly ws: string; readonly editor?: boolean; readonly launched?: readonly string[]; readonly welcomeSeen?: unknown; readonly welcomeAgain?: unknown; readonly showWelcome?: unknown };
  }
}

export function socketUrl(): string | null {
  if (window.__BULLPEN__?.ws) return window.__BULLPEN__.ws;
  const token = new URLSearchParams(location.search).get('token');
  if (!token) return null;
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}/ws?token=${encodeURIComponent(token)}`;
}

/** Failed attempts in a row (never opened) before we say the link no longer works. */
const DENIED_AFTER = 6;

/**
 * What to show after a socket closes. A socket that opened and dropped is a hiccup; attempts that
 * keep closing before they open mean the server refuses us, most likely because it restarted with
 * a new token.
 */
export function afterClose(wasOpen: boolean, failures: number): { state: ConnState; failures: number } {
  if (wasOpen) return { state: 'closed', failures: 0 };
  const next = failures + 1;
  return { state: next >= DENIED_AFTER ? 'denied' : 'closed', failures: next };
}

const listeners = new Set<(m: ServerMessage) => void>();

/** Hear every server message too, after the page has handled it (the sound wire); returns how to stop. */
export function onServerMessage(listener: (m: ServerMessage) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Token-authenticated WebSocket with capped exponential backoff. */
export function connect(onMessage: (m: ServerMessage) => void, onState: (s: ConnState) => void): void {
  const url = socketUrl();
  if (!url) {
    onState('denied');
    return;
  }
  let delay = 500;
  let failures = 0;
  const open = (): void => {
    if (failures < DENIED_AFTER) onState('connecting');
    const ws = new WebSocket(url);
    let opened = false;
    ws.onopen = () => {
      opened = true;
      delay = 500;
      onState('open');
    };
    ws.onmessage = (e: MessageEvent<string>) => {
      try {
        const data: unknown = JSON.parse(e.data);
        if (!isMessage(data)) return;
        onMessage(data);
        for (const listener of listeners) listener(data);
      } catch (err: unknown) {
        console.warn('[pixel-coworkers] bad message', err);
      }
    };
    ws.onclose = () => {
      const next = afterClose(opened, failures);
      failures = next.failures;
      onState(next.state);
      setTimeout(open, delay);
      delay = Math.min(delay * 2, 8000);
    };
  };
  open();
}
