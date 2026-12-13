import { describe, expect, it } from 'vitest';
import { defaultDoc, type DocIssue } from '../src/core/layout-doc';
import { fromTemplate } from '../src/core/templates';
import { draftStore, prefStore, type StorageLike } from '../src/web/editor-ui/drafts';
import { isDirty, nameError, projectChoices, resolveActive, saveState, shouldOfferRestore } from '../src/web/editor-ui/manager-state';
import { nameOutcome, savedLabel } from '../src/web/editor-ui/manager-state';

function memory(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const shop = { key: 'shop-0k3j1abcdef', name: 'shop' };
const app = { key: 'app-9zz8yy7xx6w', name: 'app' };
const issue = (severity: 'error' | 'warning', message: string): DocIssue => ({ code: 'office', severity, message, tiles: [] });

describe('which project the editor works on', () => {
  it('prefers the pinned project, then the workspace, then the latest session', () => {
    expect(resolveActive({ pinned: shop, workspace: app, recent: [app] })).toEqual({ project: shop, reason: 'pinned' });
    expect(resolveActive({ pinned: null, workspace: app, recent: [shop] })).toEqual({ project: app, reason: 'workspace' });
    expect(resolveActive({ pinned: null, workspace: null, recent: [shop, app] })).toEqual({ project: shop, reason: 'recent' });
    expect(resolveActive({ pinned: null, workspace: null, recent: [] })).toEqual({ project: null, reason: 'none' });
  });

  it('offers every known project and every saved one once, without the default', () => {
    const saved = [{ key: 'default', name: 'Main', updated: 1 }, { key: shop.key, name: 'Shop office', updated: 9 }, { key: 'old-1a2b3c4d5e6', name: 'Old', updated: 2 }];
    expect(projectChoices(saved, [app, shop])).toEqual([
      { key: app.key, name: 'app', layout: null, updated: null },
      { key: shop.key, name: 'shop', layout: 'Shop office', updated: 9 },
      { key: 'old-1a2b3c4d5e6', name: 'Old', layout: 'Old', updated: 2 },
    ]);
  });
});

describe('saving', () => {
  it('is blocked while errors remain, and says how many', () => {
    expect(saveState([])).toMatchObject({ canSave: true, errors: [], summary: 'No problems' });
    expect(saveState([issue('warning', 'w')])).toMatchObject({ canSave: true, summary: '1 warning' });
    const s = saveState([issue('error', 'a'), issue('error', 'b'), issue('warning', 'c')]);
    expect(s).toMatchObject({ canSave: false, summary: '2 problems to fix' });
    expect(s.errors.map((i) => i.message)).toEqual(['a', 'b']);
  });

  it('knows when the draft differs from what is saved', () => {
    expect(isDirty(defaultDoc(), defaultDoc())).toBe(false);
    expect(isDirty(defaultDoc(), { ...defaultDoc(), name: 'Other' })).toBe(true);
    expect(isDirty(null, defaultDoc())).toBe(true);
  });

  it('checks layout names like the document does', () => {
    expect(nameError('Shop office')).toBeNull();
    expect(nameError('   ')).toMatch(/name/);
    expect(nameError('a'.repeat(65))).toMatch(/64/);
    expect(nameError('<b>')).toMatch(/< or >/);
  });
});

describe('local drafts', () => {
  it('saves, loads and clears a draft per project key', () => {
    const store = draftStore(memory(), () => 1000);
    const doc = fromTemplate('small-studio');
    expect(store.save(shop.key, doc)).toBe(true);
    expect(store.load(shop.key)).toEqual({ doc, at: 1000, by: expect.any(String) });
    expect(store.load(app.key)).toBeNull();
    store.clear(shop.key);
    expect(store.load(shop.key)).toBeNull();
  });

  it('clears its own draft only, never another window\'s (QA-12)', () => {
    const mem = memory();
    const mine = draftStore(mem, () => 1, 'mine');
    const theirs = draftStore(mem, () => 2, 'theirs');
    theirs.save(shop.key, fromTemplate('small-studio'));
    mine.clearOwn(shop.key);
    expect(mine.load(shop.key)?.by).toBe('theirs');
    mine.save(shop.key, fromTemplate('blank'));
    mine.clearOwn(shop.key);
    expect(mine.load(shop.key)).toBeNull();
  });

  it('throws away a draft that does not parse (tampered or from an older build)', () => {
    const mem = memory();
    mem.setItem('bullpen.editor.draft.shop', '{"doc":{"version":3},"at":5}');
    expect(draftStore(mem).load('shop')).toBeNull();
    expect(mem.data.has('bullpen.editor.draft.shop')).toBe(false);
    mem.setItem('bullpen.editor.draft.shop', 'not json');
    expect(draftStore(mem).load('shop')).toBeNull();
  });

  it('reports a full or blocked storage instead of throwing', () => {
    const full: StorageLike = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); }, removeItem: () => undefined };
    expect(draftStore(full).save('shop', defaultDoc())).toBe(false);
  });

  it('offers to restore only a draft that differs from the saved layout', () => {
    const doc = defaultDoc();
    expect(shouldOfferRestore(null, doc)).toBe(false);
    expect(shouldOfferRestore({ doc, at: 1 }, doc)).toBe(false);
    expect(shouldOfferRestore({ doc: { ...doc, name: 'Changed' }, at: 1 }, doc)).toBe(true);
  });

  it('remembers the pinned project and the tour', () => {
    const prefs = prefStore(memory());
    expect(prefs.pinned()).toBeNull();
    prefs.pin(shop);
    expect(prefs.pinned()).toEqual(shop);
    prefs.pin(null);
    expect(prefs.pinned()).toBeNull();
    expect(prefs.toured()).toBe(false);
    prefs.setToured();
    expect(prefs.toured()).toBe(true);
  });

  it('ignores a pinned project with a bad key', () => {
    const mem = memory();
    mem.setItem('bullpen.editor.pinned', JSON.stringify({ key: '../x', name: 'x' }));
    expect(prefStore(mem).pinned()).toBeNull();
  });
});

describe('how the rename field ends (QA-15, QA-16, QA-33 e)', () => {
  it('commits a good name however it ends', () => {
    for (const how of ['enter', 'blur', 'save'] as const) expect(nameOutcome('Shop floor', how)).toEqual({ kind: 'commit' });
  });

  it('keeps a bad name open to fix on Enter or Ctrl+S', () => {
    expect(nameOutcome('  ', 'enter')).toEqual({ kind: 'fix', error: 'Give the layout a name.' });
    expect(nameOutcome('<b>', 'save')).toMatchObject({ kind: 'fix' });
  });

  it('drops a bad name on blur, so the field never stays stuck open', () => {
    expect(nameOutcome('', 'blur')).toEqual({ kind: 'cancel', error: 'Give the layout a name. The name was not changed.' });
  });
});

describe('one label for a saved layout (QA-33 d)', () => {
  it('says Saved for the layout this view saves to, and names a fallback otherwise', () => {
    expect(savedLabel('project', true)).toBe('Saved');
    expect(savedLabel('default', false)).toBe('Saved');
    expect(savedLabel('default', true)).toBe('Using the default office');
    expect(savedLabel('shipped', false)).toBe('Using the office as shipped');
  });
});
