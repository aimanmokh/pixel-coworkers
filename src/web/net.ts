import type { ServerMessage } from '../core/types';

export type ConnState = 'connecting' | 'open' | 'closed' | 'denied';

const isMessage = (v: unknown): v is ServerMessage =>
  typeof v === 'object' && v !== null && 'type' in v && (v.type === 'hello' || v.type === 'event');

/** Set by the editor extension, which hosts this page in a webview instead of serving it over http. */
declare global {
  interface Window {
    __BULLPEN__?: { readonly ws: string };
  }
}

function socketUrl(): string | null {
  if (window.__BULLPEN__?.ws) return window.__BULLPEN__.ws;
  const token = new URLSearchParams(location.search).get('token');
  if (!token) return null;
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}/ws?token=${encodeURIComponent(token)}`;
}

/** Token-authenticated WebSocket with capped exponential backoff. */
export function connect(onMessage: (m: ServerMessage) => void, onState: (s: ConnState) => void): void {
  const url = socketUrl();
  if (!url) {
    onState('denied');
    return;
  }
  let delay = 500;
  const open = (): void => {
    onState('connecting');
    const ws = new WebSocket(url);
    ws.onopen = () => {
      delay = 500;
      onState('open');
    };
    ws.onmessage = (e: MessageEvent<string>) => {
      try {
        const data: unknown = JSON.parse(e.data);
        if (isMessage(data)) onMessage(data);
      } catch (err: unknown) {
        console.warn('[bullpen] bad message', err);
      }
    };
    ws.onclose = () => {
      onState('closed');
      setTimeout(open, delay);
      delay = Math.min(delay * 2, 8000);
    };
  };
  open();
}
