import { apiTarget, onConfig } from './config';
import { LayoutLive } from './layout-live';
import { onServerMessage, socketUrl } from './net';
import { applyOfficeDoc, showLayoutNotice, type LiveOffice } from './office-reset';

/**
 * The page's LayoutLive: fetches layouts from the server with the session token, applies them to
 * the live office through office-reset, keeps the old version 2 layout as the last fallback, and
 * remembers the pin in localStorage. main.ts creates it once; it hears every server message (right
 * after main.ts's own handler, so the office editor defers its hello work by a microtask).
 */

let live: LayoutLive | null = null;

/** The one LayoutLive on the page (for the layout manager and the editor's test mode), once wired. */
export function liveLayouts(): LayoutLive | null {
  return live;
}

async function fetchDoc(key: string): Promise<unknown> {
  const target = apiTarget(socketUrl());
  if (!target) return null;
  try {
    const res = await fetch(`${target.base}/api/layouts/${encodeURIComponent(key)}`, { headers: { 'x-bullpen-token': target.token } });
    return res.status === 200 ? await res.json() : null;
  } catch {
    return null;
  }
}

export function wireLayouts(office: LiveOffice, noticeNode: HTMLElement): LayoutLive {
  live = new LayoutLive({
    fetchDoc,
    apply: (doc) => applyOfficeDoc(doc, office, performance.now()),
    notice: (text) => showLayoutNotice(noticeNode, text),
    storage: globalThis.localStorage,
  });
  const wired = live;
  onConfig('layout', (doc) => wired.legacy(doc));
  onServerMessage((m) => wired.see(m));
  return wired;
}
