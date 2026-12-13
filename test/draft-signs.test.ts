import { afterEach, describe, expect, it } from 'vitest';
import { applyDoc, ROOM_SIGNS } from '../src/core/building';
import { MAIN } from '../src/core/floors/main';
import { defaultDoc, type LayoutDoc } from '../src/core/layout-doc';
import { docPlan } from '../src/core/layout-doc/world';
import { setPreviewPlan, shownSigns, signsVersion } from '../src/web/shown-plan';
import { spineSigns } from '../src/web/spine-signs';

const renamed = (from: string, to: string): LayoutDoc => {
  const doc = defaultDoc();
  return { ...doc, rooms: doc.rooms.map((r) => (r.name === from ? { ...r, name: to } : r)) };
};
const rename = (from: string, to: string): typeof MAIN => ({ ...MAIN, rooms: MAIN.rooms.map((r) => (r.name === from ? { ...r, name: to } : r)) });

describe('room names in the editor and in Try it (QA-21)', () => {
  afterEach(() => {
    setPreviewPlan(null);
    applyDoc(defaultDoc());
  });

  it('the floor names are the draft rooms while editing, the live ones otherwise', () => {
    applyDoc(defaultDoc());
    expect(shownSigns()).toEqual(ROOM_SIGNS);
    setPreviewPlan(docPlan(renamed('Library', 'Reading room')));
    const names = shownSigns().map((s) => s.name);
    expect(names).toContain('Reading room');
    expect(names).not.toContain('Library');
  });

  it('a new room with no walls gets its name on the floor', () => {
    applyDoc(defaultDoc());
    const doc = defaultDoc();
    const lobby = doc.rooms.find((r) => r.type === 'lobby')!.rects[0]!;
    const patch = { x: lobby.x, y: lobby.y, w: 6, h: 5 };
    setPreviewPlan(docPlan({ ...doc, rooms: [{ id: 'qa-new', name: 'Quiet nook', type: 'other', rects: [patch], floor: 'iso-floor-oak' } as LayoutDoc['rooms'][number], ...doc.rooms], furniture: doc.furniture.filter((p) => p.x >= patch.x + patch.w || p.y >= patch.y + patch.h || p.x < patch.x || p.y < patch.y) }));
    expect(shownSigns().map((s) => s.name)).toContain('Quiet nook');
  });

  it('the spine signs shorten a long new name at a word, never mid-word', () => {
    const alone = spineSigns(rename('Studio', 'Platform Team')).find((s) => s.y === 20)!;
    expect(alone.right).toBe('PLATFORM');
    const paired = spineSigns(rename('Library', 'Platform Team')).find((s) => s.y === 12)!;
    expect(paired.left).not.toBe('PLATFO');
    expect(paired.left).toMatch(/^PL[A-Z]*\.$/);
    expect(paired.right).toBe('CAFE');
  });
});

describe('room names while edits come quickly (QA-07)', () => {
  afterEach(() => setPreviewPlan(null));

  it('keeps the names it has until the draft settles, then works them out once', () => {
    applyDoc(defaultDoc());
    setPreviewPlan(docPlan(renamed('Library', 'Reading room')));
    expect(shownSigns(0).map((s) => s.name)).toContain('Reading room');
    const v = signsVersion();
    setPreviewPlan(docPlan(renamed('Library', 'Quiet room')));
    expect(shownSigns(10).map((s) => s.name)).toContain('Reading room');
    expect(signsVersion(20)).toBe(v);
    expect(shownSigns(400).map((s) => s.name)).toContain('Quiet room');
    expect(signsVersion(400)).toBe(v + 1);
  });
});
