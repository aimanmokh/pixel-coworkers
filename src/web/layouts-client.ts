import { isLayoutKey } from '../core/layout-doc/project-key';
import { parseDoc } from '../core/layout-doc/parse';
import type { LayoutDoc } from '../core/layout-doc/types';
import { apiTarget } from './config';
import { socketUrl } from './net';

/**
 * The page's side of /api/layouts (docs/EDITOR.md, "Per-project layouts"): list, get, put and
 * delete one office per project key, with the session token in a header. Every reply is checked
 * again here (a key must match the pattern, a document must parse), and every failure becomes a
 * sentence the layout manager can show as it is.
 */

export interface LayoutSummary {
  readonly key: string;
  readonly name: string;
  /** Last saved, ms since the epoch. */
  readonly updated: number;
}

export interface LayoutsClient {
  list(): Promise<LayoutSummary[]>;
  get(key: string): Promise<LayoutDoc | null>;
  put(key: string, doc: LayoutDoc): Promise<void>;
  remove(key: string): Promise<void>;
}

type Target = () => { readonly base: string; readonly token: string } | null;
type Fetch = (url: string, init: RequestInit) => Promise<Response>;

const MESSAGES: Readonly<Record<number, string>> = {
  400: 'Pixel Coworkers could not read that layout.',
  403: 'Pixel Coworkers refused the request from this page. If Pixel Coworkers was restarted, reload this page.',
  404: 'There is no layout under that key.',
  409: 'You already have 200 saved layouts. Delete one first.',
  413: 'That layout is too big to save.',
  422: 'Pixel Coworkers refused that layout: it is not a working office yet.',
};

function isSummary(v: unknown): v is LayoutSummary {
  const s = v as Partial<LayoutSummary> | null;
  return typeof s === 'object' && s !== null && isLayoutKey(s.key) && typeof s.name === 'string' && typeof s.updated === 'number';
}

export function layoutsClient(target: Target = () => apiTarget(socketUrl()), fetchFn: Fetch = (u, i) => fetch(u, i)): LayoutsClient {
  async function call(path: string, init: RequestInit = {}): Promise<Response> {
    const t = target();
    if (!t) throw new Error('Not connected to Pixel Coworkers.');
    let res: Response;
    try {
      res = await fetchFn(`${t.base}/api/layouts${path}`, { ...init, headers: { 'content-type': 'application/json', 'x-bullpen-token': t.token } });
    } catch {
      throw new Error('Could not reach Pixel Coworkers. If it was restarted, reload this page.');
    }
    if (!res.ok) throw new Error(MESSAGES[res.status] ?? `Pixel Coworkers could not do that (${res.status}).`);
    return res;
  }
  const keyed = (key: string): string => {
    if (!isLayoutKey(key)) throw new Error(`"${key}" is not a layout key.`);
    return `/${key}`;
  };
  return {
    async list() {
      const body: unknown = await (await call('')).json();
      return Array.isArray(body) ? body.filter(isSummary).map((s) => ({ key: s.key, name: s.name, updated: s.updated })) : [];
    },
    async get(key) {
      const res = await call(keyed(key));
      return res.status === 204 ? null : parseDoc(await res.json());
    },
    async put(key, doc) {
      await call(keyed(key), { method: 'PUT', body: JSON.stringify(doc) });
    },
    async remove(key) {
      await call(keyed(key), { method: 'DELETE' });
    },
  };
}
