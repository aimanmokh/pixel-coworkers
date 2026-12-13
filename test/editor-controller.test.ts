import { describe, expect, it } from 'vitest';
import type { Timers } from '../src/core/editor/live-check';
import { editCommand } from '../src/core/layout-doc/history';
import { defaultDoc, planTransform, streetEdge, type LayoutDoc, type PieceDoc, type Tile } from '../src/core/layout-doc';
import type { ToolPointer } from '../src/web/editor/api';
import { editAction } from '../src/web/editor/edit-keys';
import { EditorController } from '../src/web/editor/editor';
import { toolPointer } from '../src/web/editor/pointer';
import type { LayoutProjection } from '../src/web/layout-projection';

const shipped = defaultDoc();
const withPieces = (furniture: PieceDoc[]): LayoutDoc => ({ ...shipped, furniture: [...shipped.furniture, ...furniture] });
const doc = withPieces([{ id: 'a', kind: 'plant', x: 14, y: 14 }, { id: 'b', kind: 'plant', x: 17, y: 14 }]);
const ids = (c: EditorController): string[] => [...c.selection().pieces];
const at = (c: EditorController, id: string): PieceDoc => c.doc().furniture.find((p) => p.id === id)!;

function syncTimers(): Timers & { flush(): void } {
  let jobs: (() => void)[] = [];
  return { set: (fn) => (jobs.push(fn), fn), clear: (h) => void (jobs = jobs.filter((j) => j !== h)), flush: () => { const run = jobs; jobs = []; run.forEach((j) => j()); } };
}

const ptr = (tile: Tile, piece: string | null, more: Partial<ToolPointer> = {}): ToolPointer => ({
  tile, at: [tile.x + 0.5, tile.y + 0.5], piece, button: 0, shift: false, alt: false, mod: false, ...more,
});
const key = (k: string, mods: Partial<KeyboardEvent> = {}): KeyboardEvent => ({ key: k, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...mods }) as KeyboardEvent;

describe('the editor controller', () => {
  it('clicks select, shift-clicks add and toggle, the floor deselects', () => {
    const c = new EditorController(doc, { timers: syncTimers() });
    c.pointerDown(ptr({ x: 14, y: 14 }, 'a'));
    c.pointerUp(ptr({ x: 14, y: 14 }, 'a'));
    expect(ids(c)).toEqual(['a']);
    c.pointerDown(ptr({ x: 17, y: 14 }, 'b', { shift: true }));
    c.pointerUp(ptr({ x: 17, y: 14 }, 'b', { shift: true }));
    expect(ids(c).sort()).toEqual(['a', 'b']);
    c.pointerDown(ptr({ x: 2, y: 40 }, null));
    c.pointerUp(ptr({ x: 2, y: 40 }, null));
    expect(ids(c)).toEqual([]);
  });

  it('rubber-bands pieces', () => {
    const c = new EditorController(doc, { timers: syncTimers() });
    c.pointerDown(ptr({ x: 13, y: 13 }, null));
    c.pointerMove(ptr({ x: 18, y: 15 }, null));
    c.pointerUp(ptr({ x: 18, y: 15 }, null));
    expect(ids(c).sort()).toEqual(['a', 'b']);
  });

  it('drags the selection as one undo step and checks it live', () => {
    const timers = syncTimers();
    const c = new EditorController(doc, { timers });
    c.select({ pieces: ['a', 'b'] }, 'replace');
    c.pointerDown(ptr({ x: 14, y: 14 }, 'a'));
    for (let x = 15; x <= 18; x++) c.pointerMove(ptr({ x, y: 15 }, null));
    c.pointerUp(ptr({ x: 18, y: 15 }, null));
    expect(at(c, 'a')).toMatchObject({ x: 18, y: 15 });
    expect(at(c, 'b')).toMatchObject({ x: 21, y: 15 });
    expect(c.undoLabel()).toBe('Move 2 pieces');
    c.undo();
    expect(c.doc()).toBe(doc);
    expect(c.status()).toBe('Undid: move 2 pieces.');
    c.redo();
    expect(at(c, 'a')).toMatchObject({ x: 18, y: 15 });
    expect(c.dirty()).toBe(true);
    c.markSaved();
    expect(c.dirty()).toBe(false);
  });

  it('shows issues live: the quick check during a drag, the full one after', () => {
    const timers = syncTimers();
    const c = new EditorController(doc, { timers });
    expect(c.issues()).toEqual([]);
    c.pointerDown(ptr({ x: 14, y: 14 }, 'a'));
    c.pointerMove(ptr({ x: 0, y: 14 }, null));
    expect(c.issuesOf('a')[0]?.message).toMatch(/^Plant \d+ is outside the building/);
    c.pointerUp(ptr({ x: 0, y: 14 }, null));
    timers.flush();
    expect(c.issuesOf('a').length).toBeGreaterThan(0);
    expect(c.issues().every((i) => !/\d+,\d+/.test(i.message))).toBe(true);
  });

  it('copies, pastes, cuts and duplicates with fresh ids, selecting the copies', () => {
    const c = new EditorController(doc, { timers: syncTimers() });
    c.select({ pieces: ['a'] }, 'replace');
    expect(c.keydown(key('c', { ctrlKey: true }))).toBe(true);
    c.keydown(key('v', { ctrlKey: true }));
    const first = ids(c)[0]!;
    expect(first).not.toBe('a');
    expect(at(c, first)).toMatchObject({ kind: 'plant', x: 15, y: 15 });
    c.keydown(key('v', { ctrlKey: true }));
    expect(at(c, ids(c)[0]!)).toMatchObject({ x: 16, y: 16 });
    c.keydown(key('d', { ctrlKey: true }));
    expect(at(c, ids(c)[0]!)).not.toMatchObject({ x: 16, y: 16 });
    expect(at(c, ids(c)[0]!)).toMatchObject({ kind: 'plant' });
    c.select({ pieces: ['b'] }, 'replace');
    c.keydown(key('x', { ctrlKey: true }));
    expect(c.doc().furniture.some((p) => p.id === 'b')).toBe(false);
    c.paste({ x: 10, y: 40 });
    expect(at(c, ids(c)[0]!)).toMatchObject({ x: 10, y: 40 });
  });

  it('says a piece does not turn, and adds no undo step, when R is pressed on it (QA-22)', () => {
    const c = new EditorController(withPieces([{ id: 'pod1', kind: 'pod', x: 10, y: 30, w: 4, h: 4 }]), { timers: syncTimers() });
    c.select({ pieces: ['pod1'] }, 'replace');
    c.keydown(key('.'));
    expect(at(c, 'pod1')).not.toHaveProperty('rot');
    expect(c.canUndo()).toBe(false);
    expect(c.status()).toMatch(/does not turn/);
  });

  it('rotates, nudges and deletes the selection from the keyboard', () => {
    const c = new EditorController(withPieces([{ id: 'd', kind: 'sofa', x: 10, y: 30 }]), { timers: syncTimers() });
    c.select({ pieces: ['d'] }, 'replace');
    c.keydown(key('.'));
    expect(at(c, 'd').rot).toBe(90);
    c.keydown(key('q'));
    expect(at(c, 'd').rot).toBeUndefined();
    c.keydown(key('ArrowRight', { shiftKey: true }));
    expect(at(c, 'd').x).toBe(15);
    c.keydown(key('ArrowRight'));
    expect(at(c, 'd').x).toBe(16);
    c.undo();
    expect(at(c, 'd').x).toBe(10);
    c.keydown(key('Delete'));
    expect(c.doc().furniture.some((p) => p.id === 'd')).toBe(false);
    expect(c.keydown(key('Escape'))).toBe(false);
  });

  it('nudges the way it looks on screen when the building is turned', () => {
    const turned: LayoutDoc = { ...doc, orientation: 90 };
    const c = new EditorController({ ...turned, entrance: streetEdge(turned)[0]! }, { timers: syncTimers() });
    c.select({ pieces: ['a'] }, 'replace');
    const t = c.transform();
    const before = t.tile(at(c, 'a'));
    c.keydown(key('ArrowRight'));
    expect(t.tile(at(c, 'a'))).toEqual({ x: before.x + 1, y: before.y });
  });

  it('switches tools and lets the active tool see keys first', () => {
    const c = new EditorController(doc, { timers: syncTimers() });
    const seen: string[] = [];
    c.register({ id: 'wall', label: 'Wall', shortcut: 'W', activate: () => seen.push('on'), deactivate: () => seen.push('off'), keydown: (e) => e.key === 'Escape' });
    c.setTool('wall');
    expect(c.tool()).toBe('wall');
    expect(c.keydown(key('Escape'))).toBe(true);
    c.setTool('select');
    expect(seen).toEqual(['on', 'off']);
    c.setTool('door');
    expect(c.status()).toMatch(/not available/);
  });

  it('loads a document as one undo step and resets to a new session', () => {
    const c = new EditorController(doc, { timers: syncTimers() });
    c.load(shipped, 'New from template');
    expect(c.doc()).toBe(shipped);
    expect(c.undoLabel()).toBe('New from template');
    c.reset(doc);
    expect(c.canUndo()).toBe(false);
    expect(c.dirty()).toBe(false);
  });
});

describe('editing keys', () => {
  it('map to actions', () => {
    expect(editAction(key('z', { ctrlKey: true, shiftKey: true }))).toEqual({ kind: 'redo' });
    expect(editAction(key('y', { metaKey: true }))).toEqual({ kind: 'redo' });
    expect(editAction(key('ArrowUp', { shiftKey: true }))).toEqual({ kind: 'nudge', dx: 0, dy: -5 });
    expect(editAction(key('v'))).toBeNull();
    expect(editAction(key('c', { altKey: true, ctrlKey: true }))).toBeNull();
  });
});

describe('the pointer pipeline', () => {
  /** A top-down projection: one canvas pixel per tile. */
  const flat: LayoutProjection = { tileAt: (x, y) => [x, y], tilePolygon: () => [], pickReach: 0, pickStep: 1 };

  it('turns a canvas pixel into a plan tile and picks the piece there, for any orientation', () => {
    for (const orientation of [0, 90, 180, 270] as const) {
      const d: LayoutDoc = { ...doc, orientation };
      const t = planTransform(d.footprint, orientation);
      const w = t.tile({ x: 17, y: 14 });
      const p = toolPointer(flat, d, t, w.x + 0.3, w.y + 0.6, { button: 0, shiftKey: true, altKey: false, ctrlKey: false, metaKey: true });
      expect(p.tile).toEqual({ x: 17, y: 14 });
      expect(p.piece).toBe('b');
      expect(p.shift && p.mod).toBe(true);
    }
  });
});

describe('the end of the undo history (QA-33 f)', () => {
  it('says why undo stops once the oldest steps were dropped', () => {
    const c = new EditorController(doc, { timers: syncTimers() });
    for (let i = 0; i < 205; i += 1) c.run(editCommand('Rename', (d: LayoutDoc) => ({ ...d, name: `Step ${i}` })));
    while (c.canUndo()) c.undo();
    c.undo();
    expect(c.status()).toMatch(/only the last 200 steps/);
  });

  it('says nothing special when the whole history fits', () => {
    const c = new EditorController(doc, { timers: syncTimers() });
    c.run(editCommand('Rename', (d: LayoutDoc) => ({ ...d, name: 'One' })));
    c.undo();
    c.undo();
    expect(c.status()).not.toMatch(/200/);
  });
});
