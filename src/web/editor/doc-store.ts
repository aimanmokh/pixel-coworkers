import { MAIN_SHELL } from '../../core/floors/main';
import { buildingOf, LAYOUT_VERSION, parseLayout, type LayoutFile } from '../../core/layout-file';
import { migrateSavedV2, migrateV2 } from '../../core/layout-doc/migrate';
import { parseDoc } from '../../core/layout-doc/parse';
import { defaultDoc } from '../../core/layout-doc/default-doc';
import { DOC_LIMITS, type LayoutDoc } from '../../core/layout-doc/types';
import { apiTarget, configOf, saveConfig } from '../config';
import { importLayoutText } from '../layout-io';
import { socketUrl } from '../net';

/**
 * Where the editor's draft comes from and goes to, until the per-project layout manager (builder 4)
 * takes over through the DocStore interface. Today the office still runs on the version 2 layout,
 * so a save writes the version 3 document to /api/layouts/default and, when the draft is still
 * the shipped building with unturned furniture, the version 2 layout too, so the office follows.
 */

export interface DocStore {
  load(): LayoutDoc;
  /** Resolves to a status line ("Saved."), rejects with a message the user can read. */
  save(doc: LayoutDoc): Promise<string>;
}

const strip = (doc: LayoutDoc): unknown => ({ ...doc, name: '', furniture: doc.furniture.map(({ id: _, ...p }) => p) });

/** The draft as a version 2 layout, when it is exactly something version 2 can say; else null. */
export function asV2(doc: LayoutDoc): LayoutFile | null {
  const shipped = new Map(MAIN_SHELL.rooms.map((r) => [r.name, r.floor]));
  const floors = Object.fromEntries(doc.rooms.filter((r) => !r.outdoor && r.colour === undefined && shipped.has(r.name)).map((r) => [r.name, r.floor]));
  const candidate = { version: LAYOUT_VERSION, building: buildingOf(MAIN_SHELL), furniture: doc.furniture.map(({ id: _, ...p }) => p), floors };
  const v2 = parseLayout(candidate);
  if (!v2) return null;
  return JSON.stringify(strip(migrateV2(v2))) === JSON.stringify(strip(doc)) ? v2 : null;
}

async function putDefault(doc: LayoutDoc): Promise<void> {
  const target = apiTarget(socketUrl());
  if (!target) throw new Error('Not connected to Bullpen.');
  const res = await fetch(`${target.base}/api/layouts/default`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-bullpen-token': target.token },
    body: JSON.stringify(doc),
  });
  if (res.status === 422) throw new Error('Bullpen refused that layout: it does not make a working office.');
  if (!res.ok) throw new Error(`Saving failed (${res.status}).`);
}

export const LEGACY_STORE: DocStore = {
  load: () => {
    const saved = migrateSavedV2(configOf('layout'));
    return saved && !('outdated' in saved) ? saved : defaultDoc();
  },
  save: async (doc) => {
    await putDefault(doc);
    const v2 = asV2(doc);
    if (!v2) return 'Saved. The office shows turned pieces and building changes once per-project layouts are switched on.';
    await saveConfig('layout', v2);
    return 'Saved.';
  },
};

export type DocImport = { readonly ok: true; readonly doc: LayoutDoc } | { readonly ok: false; readonly error: string };

/** A pasted or opened file: a version 3 document, or a version 2 layout migrated to one. */
export function importDocText(text: string): DocImport {
  if (text.length > DOC_LIMITS.chars) return { ok: false, error: 'That file is too big to be a Bullpen layout.' };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'That is not valid JSON.' };
  }
  const v3 = parseDoc(raw);
  if (v3) return { ok: true, doc: v3 };
  const v2 = importLayoutText(text);
  return v2.ok ? { ok: true, doc: migrateV2(v2.layout) } : v2;
}

export const docJson = (doc: LayoutDoc): string => `${JSON.stringify(doc, null, 2)}\n`;

/** Download the draft (or, inside the editor's webview where downloads may be blocked, copy it). Returns what happened. */
export async function exportDoc(doc: LayoutDoc): Promise<string> {
  const text = docJson(doc);
  if (window.__BULLPEN__) {
    try {
      await navigator.clipboard.writeText(text);
      return 'Copied';
    } catch {
      return 'Not allowed here';
    }
  }
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: 'bullpen-layout.json' });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  return 'Saved';
}
