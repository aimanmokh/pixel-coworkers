import type { ServerMessage } from '../core/types';

export type ConnState = 'connecting' | 'open' | 'closed' | 'denied';

const isMessage = (v: unknown): v is ServerMessage =>
  typeof v === 'object' && v !== null && 'type' in v && (v.type === 'hello' || v.type === 'event');

/** Token-authenticated WebSocket with capped exponential backoff. */
export function connect(onMessage: (m: ServerMessage) => void, onState: (s: ConnState) => void): void {
  const token = new URLSearchParams(location.search).get('token');
  if (!token) {
    onState('denied');
    return;
  }
  let delay = 500;
  const open = (): void => {
    onState('connecting');
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}/ws?token=${encodeURIComponent(token)}`);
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
