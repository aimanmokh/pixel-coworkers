import { describe, expect, it, vi } from 'vitest';
import { checkDoc, defaultDoc, execute, newHistory, type History, type LayoutDoc } from '../src/core/layout-doc';
import { fromTemplate } from '../src/core/templates';
import { draftStore, prefStore, type StorageLike } from '../src/web/editor-ui/drafts';
import type { EditorHost } from '../src/web/editor-ui/host';
import { LayoutSession } from '../src/web/editor-ui/layout-session';
import type { LayoutsClient } from '../src/web/layouts-client';

const shop = { key: 'shop-0k3j1abcdef', name: 'shop' };

function memory(): StorageLike {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

function fakeHost(saved: Record<string, LayoutDoc>, workspace: typeof shop | null = shop) {
  let h: History<LayoutDoc> = newHistory(defaultDoc());
  const store = new Map(Object.entries(saved));
  const layouts: LayoutsClient = {
    list: vi.fn(async () => [...store].map(([key, d]) => ({ key, name: d.name, updated: 1 }))),
    get: vi.fn(async (key: string) => store.get(key) ?? null),
    put: vi.fn(async (key: string, d: LayoutDoc) => void store.set(key, d)),
    remove: vi.fn(async (key: string) => void store.delete(key)),
  };
  const live = { apply: vi.fn(), tryDraft: vi.fn(), restore: vi.fn() };
  const host = {
    api: {
      doc: () => h.doc, run: (c: Parameters<typeof execute<LayoutDoc>>[1]) => void (h = execute(h, c)), seal: () => undefined,
      selection: () => ({ pieces: new Set<string>(), rooms: new Set<string>() }), select: () => undefined, issues: () => checkDoc(h.doc).issues,
    },
    history: { reset: (d: LayoutDoc) => void (h = newHistory(d)) },
    projects: { workspace: () => workspace, recent: () => [] },
    view: { preview: vi.fn(), focusTiles: vi.fn() },
    layouts, live,
  } as unknown as EditorHost;
  return { host, layouts, live, store, undoCount: () => h.undo.length };
}

function session(saved: Record<string, LayoutDoc>, storage = memory(), workspace: typeof shop | null = shop) {
  const f = fakeHost(saved, workspace);
  const s = new LayoutSession(f.host, draftStore(storage, () => 42), prefStore(storage), () => undefined);
  return { ...f, s, storage };
}

describe('the layout session', () => {
  it('opens the project layout, else the default, else the office as shipped', async () => {
    const studio = fromTemplate('small-studio');
    const a = session({ [shop.key]: studio, default: fromTemplate('big-open-office') });
    await a.s.open();
    expect(a.s.state).toMatchObject({ source: 'project', active: { project: shop, reason: 'workspace' } });
    expect(a.host.api.doc()).toEqual(studio);
    const b = session({ default: studio });
    await b.s.open();
    expect(b.s.state.source).toBe('default');
    const c = session({});
    await c.s.open();
    expect(c.s.state.source).toBe('shipped');
    expect(c.host.api.doc()).toEqual(defaultDoc());
  });

  it('saves to the project key, applies it live and clears the local draft', async () => {
    const t = session({});
    await t.s.open();
    t.s.newFrom('small-studio');
    t.s.autosave();
    expect(await t.s.save()).toBe(true);
    expect(t.layouts.put).toHaveBeenCalledWith(shop.key, expect.objectContaining({ name: 'Small studio' }));
    expect(t.live.apply).toHaveBeenCalled();
    expect(t.s.state).toMatchObject({ source: 'project', note: { kind: 'good' } });
    expect(t.s.dirty()).toBe(false);
    expect(draftStore(t.storage).load(shop.key)).toBeNull();
  });

  it('will not save or test a layout with errors, and says why', async () => {
    const t = session({});
    await t.s.open();
    t.s.newFrom('blank');
    expect(await t.s.save()).toBe(false);
    expect(t.layouts.put).not.toHaveBeenCalled();
    expect(t.s.state.note).toMatchObject({ kind: 'error', text: expect.stringMatching(/^Fix \d+ problems before saving/) });
    expect(t.s.tryIt()).toBe(false);
    expect(t.live.tryDraft).not.toHaveBeenCalled();
  });

  it('makes new, duplicate and revert undoable steps', async () => {
    const t = session({});
    await t.s.open();
    t.s.newFrom('copy');
    expect(t.host.api.doc().name).toBe('Main copy');
    t.s.revert();
    expect(t.host.api.doc()).toEqual(defaultDoc());
    expect(t.undoCount()).toBe(2);
  });

  it('renames with the document rules', async () => {
    const t = session({});
    await t.s.open();
    expect(t.s.rename('  Shop floor ')).toBeNull();
    expect(t.host.api.doc().name).toBe('Shop floor');
    expect(t.s.rename('<b>')).toMatch(/< or >/);
  });

  it('offers back an autosaved draft that differs from the saved layout', async () => {
    const storage = memory();
    draftStore(storage).save(shop.key, fromTemplate('small-studio'));
    const t = session({}, storage);
    await t.s.open();
    expect(t.s.state.restore?.doc.name).toBe('Small studio');
    t.s.restoreDraft();
    expect(t.host.api.doc().name).toBe('Small studio');
  });

  it('tries the draft live and goes back to the saved office', async () => {
    const t = session({});
    await t.s.open();
    expect(t.s.tryIt()).toBe(true);
    expect(t.live.tryDraft).toHaveBeenCalledWith(defaultDoc());
    expect(t.s.state.testing).toBe(true);
    t.s.backToEdit();
    expect(t.live.restore).toHaveBeenCalled();
    expect(t.s.state.testing).toBe(false);
  });

  it('uses the default again by deleting the project layout', async () => {
    const t = session({ [shop.key]: fromTemplate('small-studio') });
    await t.s.open();
    await t.s.useDefault();
    expect(t.layouts.remove).toHaveBeenCalledWith(shop.key);
    expect(t.s.state.source).toBe('shipped');
  });

  it('pins the active project', async () => {
    const t = session({});
    await t.s.open();
    t.s.pin(true);
    expect(t.s.state.active.reason).toBe('pinned');
    expect(prefStore(t.storage).pinned()).toEqual(shop);
  });

  it('saves to the default with no project, and follows broadcasts for its key', async () => {
    const t = session({}, memory(), null);
    await t.s.open();
    expect(t.s.key()).toBe('default');
    const studio = fromTemplate('small-studio');
    t.s.onBroadcast('default', studio, true);
    expect(t.host.api.doc()).toEqual(studio);
    expect(t.live.apply).toHaveBeenCalledWith(studio);
  });

  it('keeps a changed draft when the same layout is saved elsewhere', async () => {
    const t = session({});
    await t.s.open();
    t.s.rename('Mine');
    t.s.onBroadcast('default', fromTemplate('big-open-office'), true);
    expect(t.host.api.doc().name).toBe('Mine');
    expect(t.s.state.note?.text).toMatch(/draft is kept/);
  });
});
