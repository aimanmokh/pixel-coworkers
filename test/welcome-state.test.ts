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
  injectedSeen,
  seenStore,
  shouldShowWelcome,
  showWelcomeRequest,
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

function client(o: { list?: { key: string; name: string; updated: number }[]; def?: LayoutDoc | null; fail?: boolean } = {}) {
  const puts: [string, LayoutDoc][] = [];
  const c: LayoutsClient = {
    list: async () => {
      if (o.fail) throw new Error('down');
      return o.list ?? [];
    },
    get: async (key) => {
      if (o.fail) throw new Error('down');
      return key === DEFAULT_KEY ? (o.def ?? null) : null;
    },
    put: async (key, doc) => void puts.push([key, doc]),
    remove: async () => undefined,
  };
  return { c, puts };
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
    expect(shouldShowWelcome({ suppressed: false, seen: false, saved: false })).toBe(true);
    expect(shouldShowWelcome({ suppressed: true, seen: false, saved: false })).toBe(false);
    expect(shouldShowWelcome({ suppressed: false, seen: true, saved: false })).toBe(false);
    expect(shouldShowWelcome({ suppressed: false, seen: false, saved: true })).toBe(false);
  });

  it('skips choosing an office when one is already saved', () => {
    expect(welcomeSteps(false)).toEqual(['intro', 'office', 'keys']);
    expect(welcomeSteps(true)).toEqual(['intro', 'keys']);
  });
});

describe('welcome: seen state', () => {
  it('reads the extension flag or localStorage, and writes both', () => {
    const told: number[] = [];
    const storage = memory();
    const store = seenStore(storage, { injected: false, tell: () => told.push(1) });
    expect(store.seen()).toBe(false);
    store.markSeen();
    expect(store.seen()).toBe(true);
    expect(storage.data.get(SEEN_KEY)).toBe('true');
    expect(told).toEqual([1]);
    expect(seenStore(memory(), { injected: true }).seen()).toBe(true);
    expect(seenStore(memory({ [SEEN_KEY]: 'true' }), { injected: false }).seen()).toBe(true);
    expect(seenStore(memory({ [SEEN_KEY]: 'yes' }), { injected: false }).seen()).toBe(false);
  });

  it('copes without storage (blocked) and storage that throws', () => {
    expect(seenStore(null, { injected: false }).seen()).toBe(false);
    const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => undefined };
    const store = seenStore(broken, { injected: false });
    expect(store.seen()).toBe(false);
    expect(() => store.markSeen()).not.toThrow();
  });

  it('trusts only a literal true from the extension', () => {
    expect(injectedSeen(true)).toBe(true);
    expect(injectedSeen('true')).toBe(false);
    expect(injectedSeen(1)).toBe(false);
    expect(injectedSeen(undefined)).toBe(false);
  });

  it('accepts only an exact showWelcome request from the extension', () => {
    expect(showWelcomeRequest({ type: 'showWelcome' })).toBe(true);
    expect(showWelcomeRequest({ type: 'showwelcome' })).toBe(false);
    expect(showWelcomeRequest('showWelcome')).toBe(false);
    expect(showWelcomeRequest(null)).toBe(false);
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
  it('offers Current Bullpen first and Blank last', () => {
    expect(OFFICE_CHOICES.map((c) => c.id)).toEqual(['bullpen', 'small-studio', 'big-open-office', 'blank']);
    expect(OFFICE_CHOICES.filter((c) => c.recommended).map((c) => c.id)).toEqual(['bullpen']);
  });

  it('saves a template as the default layout', async () => {
    const { c, puts } = client();
    const r = await applyChoice('small-studio', c);
    expect(r.kind).toBe('saved');
    expect(puts).toHaveLength(1);
    expect(puts[0]![0]).toBe(DEFAULT_KEY);
    expect(puts[0]![1].template).toBe('small-studio');
  });

  it('never overwrites a layout that is already saved', async () => {
    const withDefault = client({ def: someDoc() });
    expect((await applyChoice('big-open-office', withDefault.c)).kind).toBe('exists');
    expect(withDefault.puts).toHaveLength(0);
    const withProject = client({ list: [{ key: 'p-abc', name: 'X', updated: 1 }] });
    expect((await applyChoice('big-open-office', withProject.c)).kind).toBe('exists');
    expect(withProject.puts).toHaveLength(0);
  });

  it('keeps the shipped office unsaved and sends Blank to the editor', async () => {
    const { c, puts } = client();
    expect((await applyChoice('bullpen', c)).kind).toBe('kept');
    expect((await applyChoice('blank', c)).kind).toBe('edit');
    expect(puts).toHaveLength(0);
  });

  it('says why when the save fails', async () => {
    const { c } = client();
    const failing: LayoutsClient = { ...c, put: async () => { throw new Error('Bullpen refused that layout.'); } };
    expect(await applyChoice('small-studio', failing)).toEqual({ kind: 'error', message: 'Bullpen refused that layout.' });
  });
});

describe('welcome: quick start keys', () => {
  it('lists the keys the page really uses', () => {
    expect(QUICK_KEYS.map((k) => k.keys)).toEqual(['B', 'E', 'Q', 'Edit office', 'Click']);
  });
});
