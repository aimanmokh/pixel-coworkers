import type { ConfigName } from '../core/configs';
import { socketUrl } from './net';

/**
 * The page's saved documents (the cast, the layout): the latest copy from the server, listeners
 * that apply it, and saving back through /api/config with the session token in a header.
 */

type Listener = (doc: unknown) => void;

const current = new Map<ConfigName, unknown>();
const listeners = new Map<ConfigName, Listener[]>();

export function configOf(name: ConfigName): unknown {
  return current.get(name) ?? null;
}

/** Run `fn` now with the current document (if any) and again whenever it changes. */
export function onConfig(name: ConfigName, fn: Listener): void {
  listeners.set(name, [...(listeners.get(name) ?? []), fn]);
  if (current.has(name)) fn(current.get(name));
}

/** A document arrived from the server (hello or a save from any view). */
export function receiveConfig(name: ConfigName, doc: unknown): void {
  current.set(name, doc);
  for (const fn of listeners.get(name) ?? []) fn(doc);
}

/** Where /api lives and the token for it, worked out from the socket address. */
export function apiTarget(ws: string | null): { readonly base: string; readonly token: string } | null {
  if (!ws) return null;
  const url = new URL(ws);
  const token = url.searchParams.get('token');
  if (!token) return null;
  return { base: `${url.protocol === 'wss:' ? 'https' : 'http'}://${url.host}`, token };
}

/** Save a document; the server validates it and tells every open view, this one included. */
export async function saveConfig(name: ConfigName, doc: unknown): Promise<void> {
  const target = apiTarget(socketUrl());
  if (!target) throw new Error('Not connected to Pixel Coworkers.');
  const res = await fetch(`${target.base}/api/config/${name}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-bullpen-token': target.token },
    body: JSON.stringify(doc),
  });
  if (res.status === 422) throw new Error('Pixel Coworkers refused that: it is not a valid file.');
  if (!res.ok) throw new Error(`Saving failed (${res.status}).`);
}
