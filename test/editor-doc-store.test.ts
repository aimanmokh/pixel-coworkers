import { describe, expect, it } from 'vitest';
import { defaultDoc } from '../src/core/layout-doc';
import { defaultLayout } from '../src/core/layout-file';
import { asV2, docJson, importDocText } from '../src/web/editor/doc-store';

const doc = defaultDoc();

describe('the interim document store', () => {
  it('saves the shipped building with unturned furniture as a version 2 layout too', () => {
    expect(asV2(doc)).toEqual(defaultLayout());
    const repainted = { ...doc, rooms: doc.rooms.map((r, i) => (i === 1 && !r.outdoor ? { id: r.id, name: r.name, type: r.type, rects: r.rects, floor: 'iso-floor-oak' } : r)) };
    expect(asV2(repainted)?.floors).toEqual({ [doc.rooms[1]!.name]: 'iso-floor-oak' });
  });

  it('but not a turned piece or a turned building', () => {
    expect(asV2({ ...doc, furniture: doc.furniture.map((p, i) => (i === 0 ? { ...p, rot: 90 as const } : p)) })).toBeNull();
    expect(asV2({ ...doc, orientation: 90 })).toBeNull();
    expect(asV2({ ...doc, walls: doc.walls.slice(1) })).toBeNull();
  });

  it('imports version 3 documents and migrates version 2 layouts', () => {
    expect(importDocText(docJson(doc))).toEqual({ ok: true, doc });
    const v2 = importDocText(JSON.stringify(defaultLayout()));
    expect(v2.ok && v2.doc.furniture.length).toBe(doc.furniture.length);
    expect(importDocText('{')).toEqual({ ok: false, error: 'That is not valid JSON.' });
    expect(importDocText('{"version":9}').ok).toBe(false);
  });
});
