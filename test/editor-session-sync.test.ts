import { describe, expect, it, vi } from 'vitest';
import { defaultDoc, type LayoutDoc } from '../src/core/layout-doc';
import { fromTemplate } from '../src/core/templates';
import { EditorController } from '../src/web/editor/editor';
import { draftStore, prefStore, type StorageLike } from '../src/web/editor-ui/drafts';
import type { EditorHost } from '../src/web/editor-ui/host';
import { LayoutSession } from '../src/web/editor-ui/layout-session';
import type { LayoutsClient } from '../src/web/layouts-client';

/** QA-12, QA-13, QA-14 and QA-33 (a, c, d): the layout session across windows, saves and reopens. */

const shop = { key: 'shop-0k3j1abcdef', name: 'shop' };

function memory(): StorageLike {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

function session(saved: Record<string, LayoutDoc>, storage = memory(), workspace: typeof shop | null = shop) {
  const api = new EditorController(defaultDoc());
  const store = new Map(Object.entries(saved));
  const layouts: LayoutsClient = {
    list: vi.fn(async () => [...store].map(([key, d]) => ({ key, name: d.name, updated: 1 }))),
    get: vi.fn(async (key: string) => store.get(key) ?? null),
    put: vi.fn(async (key: string, d: LayoutDoc) => void store.set(key, d)),
    remove: vi.fn(async (key: string) => void store.delete(key)),
  };
  const live = { apply: vi.fn(), tryDraft: vi.fn(), restore: vi.fn() };
  const host = { api, projects: { workspace: () => workspace, recent: () => [] }, page: { preview: vi.fn(), focusTiles: vi.fn() }, layouts, live } as unknown as EditorHost;
  const s = new LayoutSession(host, draftStore(storage, () => 42), prefStore(storage), () => undefined);
  return { s, api, layouts, live, store, storage };
}

describe('saves seen from other windows (QA-12)', () => {
  it('ignores the echo of its own save: no reset, no "another window" note, undo kept', async () => {
    const t = session({}, memory(), null);
    await t.s.open();
    t.s.rename('Mine');
    await t.s.save();
    t.s.onBroadcast('default', t.api.doc(), true);
    expect(t.api.undoLabel()).toBe('Rename layout');
    expect(t.s.state.note?.text).toMatch(/^Saved/);
  });

  it('treats a broadcast equal to the draft as saved, even before its own save returns', async () => {
    const t = session({}, memory(), null);
    await t.s.open();
    t.s.rename('Mine');
    t.s.onBroadcast('default', t.api.doc(), true);
    expect(t.s.dirty()).toBe(false);
    expect(t.api.undoLabel()).toBe('Rename layout');
    expect(t.s.state.note?.text ?? '').not.toMatch(/another window/);
  });

  it('follows another window\'s save while the editor is closed when nothing was changed here', async () => {
    const t = session({}, memory(), null);
    await t.s.open();
    const studio = fromTemplate('small-studio');
    t.s.onBroadcast('default', studio, false);
    await t.s.open();
    expect(t.api.doc()).toEqual(studio);
    expect(t.s.dirty()).toBe(false);
  });

  it('does not delete another window\'s autosaved draft when it saves', async () => {
    const storage = memory();
    const other = draftStore(storage, () => 7);
    other.save('default', fromTemplate('small-studio'));
    const t = session({}, storage, null);
    await t.s.open();
    t.s.rename('Mine');
    await t.s.save();
    expect(other.load('default')?.doc.name).toBe('Small studio');
  });

  it('still clears its own autosaved draft when it saves', async () => {
    const t = session({}, memory(), null);
    await t.s.open();
    t.s.rename('Mine');
    t.s.flush();
    expect(draftStore(t.storage).load('default')?.doc.name).toBe('Mine');
    t.s.autosave();
    await t.s.save();
    expect(draftStore(t.storage).load('default')).toBeNull();
  });
});

describe('save as default from a project (QA-13)', () => {
  it('leaves a project with its own layout unsaved, its draft kept, and says so', async () => {
    const studio = fromTemplate('small-studio');
    const t = session({ [shop.key]: studio });
    await t.s.open();
    t.s.rename('Renamed');
    t.s.flush();
    expect(await t.s.save(true)).toBe(true);
    expect(t.layouts.put).toHaveBeenCalledWith('default', expect.objectContaining({ name: 'Renamed' }));
    expect(t.s.state.saved).toEqual(studio);
    expect(t.s.state.source).toBe('project');
    expect(t.s.dirty()).toBe(true);
    expect(t.live.apply).not.toHaveBeenCalled();
    expect(draftStore(t.storage).load(shop.key)?.doc.name).toBe('Renamed');
    expect(t.s.state.note?.text).toMatch(/shop still uses its own layout/);
  });

  it('counts as saved for a project that uses the default office', async () => {
    const t = session({});
    await t.s.open();
    t.s.rename('Renamed');
    await t.s.save(true);
    expect(t.s.dirty()).toBe(false);
    expect(t.s.state.source).toBe('default');
    expect(t.live.apply).toHaveBeenCalled();
  });
});

describe('one label for one saved state (QA-33 d)', () => {
  it('a save with no project is the default office, not a project\'s own', async () => {
    const t = session({}, memory(), null);
    await t.s.open();
    t.s.rename('Renamed');
    await t.s.save();
    expect(t.s.state.source).toBe('default');
    await t.s.open();
    expect(t.s.state.source).toBe('default');
  });
});

describe('closing and reopening the editor (QA-14)', () => {
  it('keeps the draft and its undo history when the editor is reopened', async () => {
    const t = session({});
    await t.s.open();
    t.s.newFrom('small-studio');
    t.s.flush();
    await t.s.open();
    expect(t.api.doc().name).toBe('Small studio');
    expect(t.api.undoLabel()).toBe('New layout');
    expect(t.s.state.restore).toBeNull();
  });

  it('loads afresh when the project changed in between', async () => {
    let workspace: typeof shop | null = shop;
    const t = session({});
    (t.s as unknown as { host: EditorHost }).host.projects.workspace = () => workspace;
    await t.s.open();
    t.s.newFrom('small-studio');
    workspace = null;
    await t.s.open();
    expect(t.s.key()).toBe('default');
    expect(t.api.doc()).toEqual(defaultDoc());
  });

  it('never overwrites or deletes an offered draft before the user chooses', async () => {
    const storage = memory();
    draftStore(storage).save(shop.key, fromTemplate('small-studio'));
    const t = session({}, storage);
    await t.s.open();
    expect(t.s.state.restore?.doc.name).toBe('Small studio');
    t.s.flush();
    expect(draftStore(storage).load(shop.key)?.doc.name).toBe('Small studio');
    t.s.rename('Something else');
    t.s.flush();
    expect(draftStore(storage).load(shop.key)?.doc.name).toBe('Small studio');
    t.s.discardDraft();
    t.s.flush();
    expect(draftStore(storage).load(shop.key)?.doc.name).toBe('Something else');
  });
});

describe('autosave and notes (QA-33 a, c)', () => {
  it('flush writes a pending autosave at once (the page is going away)', async () => {
    const t = session({});
    await t.s.open();
    t.s.rename('Quick');
    t.s.autosave();
    t.s.flush();
    expect(draftStore(t.storage).load(shop.key)?.doc.name).toBe('Quick');
  });

  it('clears a note once the draft changes after it', async () => {
    const t = session({});
    await t.s.open();
    t.s.newFrom('small-studio');
    t.s.autosave();
    expect(t.s.state.note?.text).toMatch(/Small studio/);
    t.api.undo();
    t.s.autosave();
    expect(t.s.state.note).toBeNull();
    t.s.flush();
  });
});

describe('the project being edited stays put (QA-14)', () => {
  it('keeps the latest-session project across reopens while another project gets busier', async () => {
    const blog = { key: 'blog-0k3j1abcdef', name: 'blog' };
    let recent = [shop, blog];
    const t = session({}, memory(), null);
    (t.s as unknown as { host: EditorHost }).host.projects.recent = () => recent;
    await t.s.open();
    expect(t.s.key()).toBe(shop.key);
    t.s.newFrom('small-studio');
    recent = [blog, shop];
    await t.s.open();
    expect(t.s.key()).toBe(shop.key);
    expect(t.api.doc().name).toBe('Small studio');
  });
});

describe('the editor opens the office on screen (QA-12)', () => {
  it('picks the latest-session project the page shows, so two windows edit the same layout', async () => {
    const blog = { key: 'blog-0k3j1abcdef', name: 'blog' };
    const t = session({}, memory(), null);
    const projects = (t.s as unknown as { host: { projects: Record<string, unknown> } }).host.projects;
    projects.recent = () => [blog, shop];
    projects.shown = () => shop.key;
    await t.s.open();
    expect(t.s.key()).toBe(shop.key);
  });
});
