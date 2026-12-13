import { describe, expect, it } from 'vitest';
import { DEFAULT_KEY } from '../src/core/layout-doc/project-key';
import { TEMPLATES } from '../src/core/templates';
import type { LayoutDoc } from '../src/core/layout-doc/types';
import type { LayoutsClient } from '../src/web/layouts-client';
import {
  OFFICE_CHOICES,
  QUICK_KEYS,
  SEEN_KEY,
  applyChoice,
  hasSavedLayout,
  injectedMemory,
  previewTarget,
  seenStore,
  shouldShowWelcome,
  welcomeMessage,
  welcomeSteps,
  welcomeSuppressed,
} from '../src/web/welcome/welcome-state';

function memory(init: Record<string, string> = {}) {
  const data = new Map(Object.entries(init));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

/** A fake /api/layouts that keeps what is put (a JSON copy, as the server would) and lists it. */
function client(o: { list?: { key: string; name: string; updated: number }[]; def?: LayoutDoc | null; fail?: boolean } = {}) {
  const puts: [string, LayoutDoc][] = [];
  const removed: string[] = [];
  const store = new Map<string, LayoutDoc>(o.def ? [[DEFAULT_KEY, o.def]] : []);
  const c: LayoutsClient = {
    list: async () => {
      if (o.fail) throw new Error('down');
      return [...(o.list ?? []), ...[...store.entries()].map(([key, d]) => ({ key, name: d.name, updated: 1 }))];
    },
    get: async (key) => {
      if (o.fail) throw new Error('down');
      return store.get(key) ?? null;
    },
    put: async (key, doc) => {
      puts.push([key, doc]);
      store.set(key, JSON.parse(JSON.stringify(doc)) as LayoutDoc);
    },
    remove: async (key) => {
      removed.push(key);
      store.delete(key);
    },
  };
  return { c, puts, removed, store };
}

const someDoc = (): LayoutDoc => TEMPLATES.find((t) => t.id === 'small-studio')!.doc();

describe('welcome: when it shows', () => {
  it('is turned off by ?welcome=0 only', () => {
    expect(welcomeSuppressed('?welcome=0')).toBe(true);
    expect(welcomeSuppressed('?token=abc&welcome=0')).toBe(true);
    expect(welcomeSuppressed('?welcome=1')).toBe(false);
    expect(welcomeSuppressed('')).toBe(false);
    expect(welcomeSuppressed('?token=abc')).toBe(false);
  });

  it('shows only when not seen, not suppressed and no layout is saved', () => {
    expect(shouldShowWelcome({ suppressed: false, memory: 'unset', saved: false })).toBe(true);
    expect(shouldShowWelcome({ suppressed: true, memory: 'unset', saved: false })).toBe(false);
    expect(shouldShowWelcome({ suppressed: false, memory: 'seen', saved: false })).toBe(false);
    expect(shouldShowWelcome({ suppressed: false, memory: 'unset', saved: true })).toBe(false);
  });

  it('comes back when "Don\'t show this again" was unticked, even once an office is saved', () => {
    expect(shouldShowWelcome({ suppressed: false, memory: 'again', saved: false })).toBe(true);
    expect(shouldShowWelcome({ suppressed: false, memory: 'again', saved: true })).toBe(true);
    expect(shouldShowWelcome({ suppressed: true, memory: 'again', saved: true })).toBe(false);
  });

  it('skips choosing an office when one is already saved', () => {
    expect(welcomeSteps(false)).toEqual(['intro', 'office', 'keys']);
    expect(welcomeSteps(true)).toEqual(['intro', 'keys']);
  });
});

describe('welcome: seen state', () => {
  it('reads the extension flag or localStorage, and writes both', () => {
    const told: boolean[] = [];
    const storage = memory();
    const store = seenStore(storage, { injected: null, tell: (dontShow) => told.push(dontShow) });
    expect(store.memory()).toBe('unset');
    store.remember(true);
    expect(store.memory()).toBe('seen');
    expect(storage.data.get(SEEN_KEY)).toBe('true');
    expect(told).toEqual([true]);
    expect(seenStore(memory(), { injected: 'seen' }).memory()).toBe('seen');
    expect(seenStore(memory({ [SEEN_KEY]: 'true' }), { injected: null }).memory()).toBe('seen');
    expect(seenStore(memory({ [SEEN_KEY]: 'yes' }), { injected: null }).memory()).toBe('unset');
  });

  it('remembers an unticked box as "show it again", over an earlier "seen"', () => {
    const told: boolean[] = [];
    const storage = memory({ [SEEN_KEY]: 'true' });
    const store = seenStore(storage, { injected: 'seen', tell: (dontShow) => told.push(dontShow) });
    store.remember(false);
    expect(store.memory()).toBe('again');
    expect(storage.data.get(SEEN_KEY)).toBe('again');
    expect(told).toEqual([false]);
    expect(seenStore(memory({ [SEEN_KEY]: 'again' }), { injected: null }).memory()).toBe('again');
    expect(seenStore(memory({ [SEEN_KEY]: 'true' }), { injected: 'again' }).memory()).toBe('again');
  });

  it('copes without storage (blocked) and storage that throws', () => {
    expect(seenStore(null, { injected: null }).memory()).toBe('unset');
    const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => undefined };
    const store = seenStore(broken, { injected: null });
    expect(store.memory()).toBe('unset');
    expect(() => store.remember(true)).not.toThrow();
    expect(store.memory()).toBe('seen');
  });

  it('trusts only literal true flags from the extension, and nothing outside it', () => {
    expect(injectedMemory({ editor: true, welcomeSeen: true })).toBe('seen');
    expect(injectedMemory({ editor: true, welcomeAgain: true })).toBe('again');
    expect(injectedMemory({ editor: true, welcomeSeen: false })).toBe('unset');
    expect(injectedMemory({ editor: true, welcomeSeen: 'true' })).toBe('unset');
    expect(injectedMemory({ editor: false, welcomeSeen: true })).toBeNull();
    expect(injectedMemory(undefined)).toBeNull();
  });

  it('accepts only the exact show and closed messages from the extension', () => {
    expect(welcomeMessage({ type: 'showWelcome' })).toBe('show');
    expect(welcomeMessage({ type: 'welcomeClosed' })).toBe('closed');
    expect(welcomeMessage({ type: 'showWelcome', extra: 1 })).toBeNull();
    expect(welcomeMessage({ type: 'showwelcome' })).toBeNull();
    expect(welcomeMessage('showWelcome')).toBeNull();
    expect(welcomeMessage(null)).toBeNull();
    expect(welcomeMessage([])).toBeNull();
  });
});

describe('welcome: saved layouts', () => {
  it('sees a project layout, the default, or nothing', async () => {
    expect(await hasSavedLayout(client().c)).toBe(false);
    expect(await hasSavedLayout(client({ list: [{ key: 'p-abc', name: 'X', updated: 1 }] }).c)).toBe(true);
    expect(await hasSavedLayout(client({ def: someDoc() }).c)).toBe(true);
  });

  it('treats an unreachable server as saved, so the welcome stays away', async () => {
    expect(await hasSavedLayout(client({ fail: true }).c)).toBe(true);
  });
});

describe('welcome: choosing an office', () => {
  it('offers Classic office first and Blank last', () => {
    expect(OFFICE_CHOICES.map((c) => c.id)).toEqual(['bullpen', 'small-studio', 'big-open-office', 'blank']);
    expect(OFFICE_CHOICES.filter((c) => c.recommended).map((c) => c.id)).toEqual(['bullpen']);
  });

  it('saves a template as the default layout', async () => {
    const { c, puts } = client();
    const r = await applyChoice('small-studio', c, null);
    expect(r.kind).toBe('saved');
    expect(puts).toHaveLength(1);
    expect(puts[0]![0]).toBe(DEFAULT_KEY);
    expect(puts[0]![1].template).toBe('small-studio');
  });

  it('never overwrites a layout that is already saved', async () => {
    const withDefault = client({ def: someDoc() });
    expect((await applyChoice('big-open-office', withDefault.c, null)).kind).toBe('exists');
    expect(withDefault.puts).toHaveLength(0);
    const withProject = client({ list: [{ key: 'p-abc', name: 'X', updated: 1 }] });
    expect((await applyChoice('big-open-office', withProject.c, null)).kind).toBe('exists');
    expect(withProject.puts).toHaveLength(0);
  });

  it('keeps the shipped office unsaved and sends Blank to the editor', async () => {
    const { c, puts, removed } = client();
    expect((await applyChoice('bullpen', c, null)).kind).toBe('kept');
    expect(await applyChoice('blank', c, null)).toEqual({ kind: 'edit', cleared: false });
    expect(puts).toHaveLength(0);
    expect(removed).toHaveLength(0);
  });

  it('lets you change your mind: its own save is replaced, or removed for Classic office or Blank', async () => {
    const f = client();
    const big = await applyChoice('big-open-office', f.c, null);
    if (big.kind !== 'saved') throw new Error(big.kind);
    const small = await applyChoice('small-studio', f.c, big.doc);
    if (small.kind !== 'saved') throw new Error(small.kind);
    expect(f.store.get(DEFAULT_KEY)?.template).toBe('small-studio');
    expect((await applyChoice('bullpen', f.c, small.doc)).kind).toBe('cleared');
    expect(f.store.has(DEFAULT_KEY)).toBe(false);
    const again = await applyChoice('big-open-office', f.c, null);
    if (again.kind !== 'saved') throw new Error(again.kind);
    expect(await applyChoice('blank', f.c, again.doc)).toEqual({ kind: 'edit', cleared: true });
    expect(f.store.has(DEFAULT_KEY)).toBe(false);
  });

  it('still never touches an office saved elsewhere meanwhile', async () => {
    const f = client();
    const big = await applyChoice('big-open-office', f.c, null);
    if (big.kind !== 'saved') throw new Error(big.kind);
    f.store.set(DEFAULT_KEY, someDoc());
    expect((await applyChoice('small-studio', f.c, big.doc)).kind).toBe('exists');
    expect((await applyChoice('bullpen', f.c, big.doc)).kind).toBe('exists');
    expect(await applyChoice('blank', f.c, big.doc)).toEqual({ kind: 'edit', cleared: false });
    expect(f.store.get(DEFAULT_KEY)?.template).toBe('small-studio');
    expect(f.removed).toHaveLength(0);
  });

  it('says why when the save or the check fails', async () => {
    const { c } = client();
    const failing: LayoutsClient = { ...c, put: async () => { throw new Error('Pixel Coworkers refused that layout.'); } };
    expect(await applyChoice('small-studio', failing, null)).toEqual({ kind: 'error', message: 'Pixel Coworkers refused that layout.' });
    const down = client({ fail: true });
    expect((await applyChoice('small-studio', down.c, null)).kind).toBe('error');
    expect(down.puts).toHaveLength(0);
  });

  it('previews the shipped office only when the welcome has saved something else', () => {
    expect(previewTarget('bullpen', false)).toBeNull();
    expect(previewTarget('bullpen', true)).toBe('bullpen');
    expect(previewTarget('blank', true)).toBeNull();
    expect(previewTarget('small-studio', false)).toBe('small-studio');
    expect(previewTarget(null, true)).toBeNull();
  });
});

describe('welcome: quick start keys', () => {
  it('lists the keys the page really uses', () => {
    expect(QUICK_KEYS.map((k) => k.keys)).toEqual(['B', 'E', 'Q', 'N', 'Edit office', 'Click']);
  });

  it('draws only real keys as key caps', () => {
    expect(QUICK_KEYS.filter((k) => k.kind === 'key').map((k) => k.keys)).toEqual(['B', 'E', 'Q', 'N']);
    expect(QUICK_KEYS.find((k) => k.keys === 'Edit office')?.kind).toBe('button');
    expect(QUICK_KEYS.find((k) => k.keys === 'Click')?.kind).toBe('mouse');
    expect(QUICK_KEYS.find((k) => k.keys === 'E')?.what).toMatch(/dog/);
  });
});
