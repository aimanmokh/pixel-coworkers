import { isLayoutKey } from '../../core/layout-doc/project-key';
import { parseDoc } from '../../core/layout-doc/parse';
import type { LayoutDoc } from '../../core/layout-doc/types';
import type { ProjectRef } from './manager-state';

/**
 * What the editor keeps in the browser: an autosaved draft per project key (so a closed tab or a
 * crash loses nothing), the pinned project and whether the tour has been seen. Everything read
 * back is checked again; anything that does not parse is dropped, never trusted.
 */

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface LocalDraft {
  readonly doc: LayoutDoc;
  /** When it was written, ms since the epoch. */
  readonly at: number;
  /** Which page wrote it (one id per page load), so a save in one window never deletes another's draft. */
  readonly by?: string;
}

const DRAFT = 'bullpen.editor.draft.';
const PINNED = 'bullpen.editor.pinned';
const TOURED = 'bullpen.editor.toured';

function readJson(storage: StorageLike, key: string): unknown {
  try {
    const text = storage.getItem(key);
    return text === null ? null : JSON.parse(text);
  } catch {
    return undefined;
  }
}

function write(storage: StorageLike, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export interface DraftStore {
  save(key: string, doc: LayoutDoc): boolean;
  load(key: string): LocalDraft | null;
  /** Remove the draft under this key, whoever wrote it (the user discarded it). */
  clear(key: string): void;
  /** Remove the draft only if this page wrote it (after a save or revert here). */
  clearOwn(key: string): void;
}

const pageId = (): string => Math.random().toString(36).slice(2, 10);

export function draftStore(storage: StorageLike, now: () => number = Date.now, by: string = pageId()): DraftStore {
  const load = (key: string): LocalDraft | null => {
    const raw = readJson(storage, DRAFT + key) as { doc?: unknown; at?: unknown; by?: unknown } | null | undefined;
    if (raw === null) return null;
    const doc = raw ? parseDoc(raw.doc) : null;
    if (!doc || typeof raw?.at !== 'number') {
      storage.removeItem(DRAFT + key);
      return null;
    }
    return typeof raw.by === 'string' ? { doc, at: raw.at, by: raw.by } : { doc, at: raw.at };
  };
  return {
    save: (key, doc) => write(storage, DRAFT + key, JSON.stringify({ doc, at: now(), by })),
    load,
    clear: (key) => storage.removeItem(DRAFT + key),
    clearOwn: (key) => void (load(key)?.by === by && storage.removeItem(DRAFT + key)),
  };
}

export interface PrefStore {
  pinned(): ProjectRef | null;
  pin(project: ProjectRef | null): void;
  toured(): boolean;
  setToured(): void;
}

export function prefStore(storage: StorageLike): PrefStore {
  return {
    pinned() {
      const p = readJson(storage, PINNED) as Partial<ProjectRef> | null | undefined;
      return p && isLayoutKey(p.key) && typeof p.name === 'string' ? { key: p.key, name: p.name } : null;
    },
    pin: (project) => (project ? void write(storage, PINNED, JSON.stringify(project)) : storage.removeItem(PINNED)),
    toured: () => readJson(storage, TOURED) === true,
    setToured: () => void write(storage, TOURED, 'true'),
  };
}

/** The page's storage, or a do-nothing one where it is blocked (some webviews, private modes). */
export function browserStorage(): StorageLike {
  try {
    const s = window.localStorage;
    s.getItem(PINNED);
    return s;
  } catch {
    return { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
  }
}
