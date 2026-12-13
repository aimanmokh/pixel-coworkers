import { describe, expect, it } from 'vitest';
import { defaultDoc } from '../src/core/layout-doc';
import { defaultLayout } from '../src/core/layout-file';
import { fromTemplate } from '../src/core/templates';
import { docFileName, docJson, importDocText } from '../src/web/layout-io';

describe('version 3 layout export and import', () => {
  it('reads back exactly what it exports', () => {
    const doc = fromTemplate('small-studio');
    const r = importDocText(docJson(doc));
    expect(r).toMatchObject({ ok: true, doc, migrated: false, errors: 0 });
  });

  it('names the download after the office', () => {
    expect(docFileName({ ...defaultDoc(), name: 'Shop office #2' })).toBe('pixel-coworkers-shop-office-2.json');
    expect(docFileName({ ...defaultDoc(), name: '!!!' })).toBe('pixel-coworkers-layout.json');
  });

  it('migrates a version 2 file and says so', () => {
    const r = importDocText(JSON.stringify(defaultLayout()));
    expect(r).toMatchObject({ ok: true, migrated: true });
    if (r.ok) expect(r.note).toMatch(/older version of Pixel Coworkers/);
  });

  it('converts a version 2 file that has problems, so they can be fixed in the editor (QA-33 b)', () => {
    const noCoffee = { ...defaultLayout(), furniture: defaultLayout().furniture.filter((p) => p.kind !== 'coffee') };
    const r = importDocText(JSON.stringify(noCoffee));
    expect(r).toMatchObject({ ok: true, migrated: true });
    if (r.ok) expect(r.errors).toBeGreaterThan(0);
  });

  it('says a version 1 file is for an older building, not that it is no layout (QA-33 b)', () => {
    const r = importDocText(JSON.stringify({ version: 1, furniture: [] }));
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/older building/) });
  });

  it('loads a layout that still has problems, and counts them, so it can be fixed in the editor', () => {
    const r = importDocText(docJson(fromTemplate('blank')));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.errors).toBeGreaterThan(0);
      expect(r.note).toMatch(/problem/);
    }
  });

  it.each([
    ['{nope', /not valid JSON/],
    ['[1,2]', /not a Pixel Coworkers layout/],
    ['"text"', /not a Pixel Coworkers layout/],
    ['{"version":9,"name":"x"}', /newer version/],
    ['{"version":3,"name":"x"}', /missing or broken: orientation, footprint/],
    [JSON.stringify({ ...defaultDoc(), sneaky: 1 }), /unknown field: sneaky/],
    [JSON.stringify({ ...defaultDoc(), name: '<script>' }), /name/],
    ['{"version":2,"furniture":[]}', /not a Pixel Coworkers layout/],
  ])('explains what is wrong with %s', (text, why) => {
    const r = importDocText(text);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(why);
  });

  it('refuses a file that is too big before parsing it', () => {
    const r = importDocText(' '.repeat(200_000));
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/too big/) });
  });

  it('never keeps anything from the file but the known fields', () => {
    const r = importDocText(JSON.stringify({ ...defaultDoc(), __proto__: { evil: true } }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(Object.keys(r.doc)).not.toContain('evil');
  });
});
