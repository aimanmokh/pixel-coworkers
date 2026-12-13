import { describe, expect, it } from 'vitest';
import { copyPieces, pasteClip } from '../src/core/editor/clipboard';
import { deleteCommand, dragKey, duplicateCommand, moveCommand, pasteCommand, piecesLabel, rotateCommand } from '../src/core/editor/commands';
import { EMPTY_SELECTION, pruneSelection, selectAllPieces, selectedPieces, selectIds } from '../src/core/editor/selection';
import { blockedTiles, centredOrigin, planPoint, snapTile, wallSnap } from '../src/core/editor/snap';
import { addedErrors, liveIssues } from '../src/core/editor/live-check';
import { pieceRect } from '../src/core/pieces';
import { EditorController } from '../src/web/editor/editor';
import { defaultDoc, execute, newHistory, planTransform, ROTATIONS, seal, undo, type LayoutDoc, type PieceDoc } from '../src/core/layout-doc';

const base = (furniture: PieceDoc[]): LayoutDoc => ({ ...defaultDoc(), furniture });
const doc = base([
  { id: 'a', kind: 'desk', x: 4, y: 10 },
  { id: 'b', kind: 'plant', x: 9, y: 10 },
]);

describe('duplicate (QA-23)', () => {
  const overlap = (a: PieceDoc, b: PieceDoc): boolean => {
    const [p, q] = [pieceRect(a), pieceRect(b)];
    return p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;
  };

  it('puts the copy beside the original, not on top of it, where it fits', () => {
    const one = base([{ id: 'a', kind: 'table', x: 8, y: 7, w: 3, h: 1, chairs: true }]);
    const dup = duplicateCommand(one, ['a']);
    const after = dup.cmd.apply(one);
    const copy = after.furniture.find((p) => p.id === dup.ids[0])!;
    expect(overlap(copy, one.furniture[0]!)).toBe(false);
    expect(addedErrors(one, after)).toEqual([]);
  });

  it('moves a group together, keeping its shape', () => {
    const dup = duplicateCommand(doc, ['a', 'b']);
    const after = dup.cmd.apply(doc);
    const [ca, cb] = dup.ids.map((id) => after.furniture.find((p) => p.id === id)!);
    expect(cb!.x - ca!.x).toBe(5);
    expect(cb!.y - ca!.y).toBe(0);
    for (const c of [ca!, cb!]) for (const o of doc.furniture) expect(overlap(c, o)).toBe(false);
    const errors = (d: LayoutDoc): number => liveIssues(d).filter((i) => i.severity === 'error').length;
    expect(errors(after)).toBe(errors(doc));
  });
});

describe('duplicate where nothing beside it is free (QA-23 limit)', () => {
  const office = defaultDoc();
  const dupOf = (kind: string): { copy: PieceDoc; original: PieceDoc; after: LayoutDoc } => {
    const original = office.furniture.find((p) => p.kind === kind)!;
    const dup = duplicateCommand(office, [original.id]);
    const after = dup.cmd.apply(office);
    return { copy: after.furniture.find((p) => p.id === dup.ids[0])!, original, after };
  };

  it('finds the nearest free spot for a desk from a full row instead of landing it with problems', () => {
    const { after } = dupOf('desk');
    expect(addedErrors(office, after)).toEqual([]);
  });

  it('finds a free spot that fits the 5x5 glass pod, however far from it', () => {
    const studio = office.rooms.find((r) => r.name === 'Studio')!.rects[0]!;
    const inStudio = (p: PieceDoc): boolean => {
      const r = pieceRect(p);
      return r.x >= studio.x && r.y >= studio.y && r.x + r.w <= studio.x + studio.w && r.y + r.h <= studio.y + studio.h;
    };
    const roomy: LayoutDoc = { ...office, furniture: office.furniture.filter((p) => !inStudio(p)) };
    const pod = roomy.furniture.find((p) => p.kind === 'pod')!;
    const dup = duplicateCommand(roomy, [pod.id]);
    expect(addedErrors(roomy, dup.cmd.apply(roomy))).toEqual([]);
  });

  it('says so when no spot in the whole office fits the copy', () => {
    const c = new EditorController(office, { timers: { set: (fn) => fn, clear: () => undefined } });
    c.select({ pieces: [office.furniture.find((p) => p.kind === 'pod')!.id] }, 'replace');
    c.duplicate();
    expect(c.status()).toMatch(/No free spot/);
  });
});

describe('selection', () => {
  it('replaces, adds, toggles and removes', () => {
    let s = selectIds(EMPTY_SELECTION, { pieces: ['a'] }, 'replace');
    expect([...s.pieces]).toEqual(['a']);
    s = selectIds(s, { pieces: ['b'] }, 'add');
    expect([...s.pieces]).toEqual(['a', 'b']);
    s = selectIds(s, { pieces: ['a'] }, 'toggle');
    expect([...s.pieces]).toEqual(['b']);
    s = selectIds(s, { pieces: ['b'] }, 'remove');
    expect(s.pieces.size).toBe(0);
    expect(selectIds(s, { pieces: [] }, 'add')).toBe(s);
  });

  it('keeps rooms when only pieces are touched, and replace clears both', () => {
    const s = selectIds(EMPTY_SELECTION, { rooms: ['lobby'] }, 'replace');
    expect([...selectIds(s, { pieces: ['a'] }, 'add').rooms]).toEqual(['lobby']);
    expect(selectIds(s, { pieces: ['a'] }, 'replace').rooms.size).toBe(0);
  });

  it('prunes ids that left the document and lists pieces in document order', () => {
    const s = selectIds(EMPTY_SELECTION, { pieces: ['b', 'gone', 'a'] }, 'replace');
    expect([...pruneSelection(s, doc).pieces].sort()).toEqual(['a', 'b']);
    expect(selectedPieces(s, doc)).toEqual(['a', 'b']);
    expect(selectAllPieces(doc).pieces.size).toBe(2);
  });
});

describe('clipboard', () => {
  it('pastes with fresh ids, one tile on each time, or centred on a tile', () => {
    const clip = copyPieces(doc, ['a', 'b'])!;
    expect(clip.box).toEqual({ x: 4, y: 10, w: 6, h: 1 });
    const one = pasteClip(doc, clip);
    expect(one.ids).toEqual(['p1', 'p2']);
    expect(one.doc.furniture.slice(-2)).toEqual([{ id: 'p1', kind: 'desk', x: 5, y: 11 }, { id: 'p2', kind: 'plant', x: 10, y: 11 }]);
    const two = pasteClip(one.doc, one.next);
    expect(two.doc.furniture.slice(-2).map((p) => [p.id, p.x, p.y])).toEqual([['p3', 6, 12], ['p4', 11, 12]]);
    const at = pasteClip(doc, clip, { x: 20, y: 30 });
    expect(at.doc.furniture.slice(-2).map((p) => [p.x, p.y])).toEqual([[18, 30], [23, 30]]);
    expect(copyPieces(doc, ['nope'])).toBeNull();
  });
});

describe('pointer maths and snapping', () => {
  it('maps a fractional world point into the right plan tile for every orientation', () => {
    const footprint = [{ x: 3, y: 4, w: 7, h: 5 }];
    for (const o of ROTATIONS) {
      const t = planTransform(footprint, o);
      for (const plan of [{ x: 3, y: 4 }, { x: 9, y: 4 }, { x: 5, y: 8 }]) {
        const w = t.tile(plan);
        for (const [fu, fv] of [[0.05, 0.05], [0.95, 0.5], [0.5, 0.95]] as const) {
          expect(snapTile(planPoint(t, w.x + fu, w.y + fv))).toEqual(plan);
        }
        expect(planPoint(t, w.x + 0.5, w.y + 0.5)).toEqual([plan.x + 0.5, plan.y + 0.5]);
      }
    }
  });

  it('centres a box under the pointer', () => {
    expect(centredOrigin([10.5, 7.5], 3, 1)).toEqual({ x: 9, y: 7 });
    expect(centredOrigin([10.2, 7.9], 1, 1)).toEqual({ x: 10, y: 7 });
  });

  it('pulls a box one tile short of a wall flush against it', () => {
    const tiny: LayoutDoc = { ...doc, footprint: [{ x: 1, y: 2, w: 10, h: 10 }], walls: [], doorways: [] };
    expect(wallSnap(tiny, { x: 2, y: 5, w: 3, h: 1 })).toEqual([-1, 0]);
    expect(wallSnap(tiny, { x: 1, y: 5, w: 3, h: 1 })).toEqual([0, 0]);
    expect(wallSnap(tiny, { x: 5, y: 10, w: 1, h: 1 })).toEqual([0, 1]);
    expect(wallSnap(tiny, { x: 5, y: 6, w: 1, h: 1 })).toEqual([0, 0]);
    expect(blockedTiles(tiny)({ x: 0, y: 5 })).toBe(true);
  });
});

describe('commands', () => {
  it('label themselves and undo exactly', () => {
    expect(piecesLabel(doc, ['a'], 'Move')).toBe('Move desk');
    expect(piecesLabel(doc, ['a', 'b'], 'Move')).toBe('Move 2 pieces');
    for (const cmd of [moveCommand(doc, ['a'], 1, 2), rotateCommand(doc, ['a', 'b'], 90), deleteCommand(doc, ['b'])]) {
      expect(cmd.invert(doc).apply(cmd.apply(doc))).toEqual(doc);
    }
  });

  it('a drag is one undo step', () => {
    const key = dragKey(['a']);
    let h = newHistory(doc);
    for (let i = 0; i < 5; i++) h = execute(h, moveCommand(h.doc, ['a'], 1, 0, key));
    h = seal(h);
    expect(h.doc.furniture[0]).toMatchObject({ x: 9 });
    expect(h.undo).toHaveLength(1);
    expect(undo(h).doc).toBe(doc);
  });

  it('duplicate and paste know their new ids before running', () => {
    const dup = duplicateCommand(doc, ['a']);
    expect(dup.ids).toEqual(['p1']);
    expect(dup.cmd.apply(doc).furniture.at(-1)).toMatchObject({ id: 'p1', kind: 'desk' });
    const paste = pasteCommand(doc, copyPieces(doc, ['b'])!);
    expect(paste.cmd.apply(doc)).toBe(paste.doc);
    expect(paste.cmd.label).toBe('Paste plant');
  });
});
