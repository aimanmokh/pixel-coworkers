import { describe, expect, it } from 'vitest';
import { defaultLayout } from '../src/core/layout-file';
import { addPiece, canUndo, movePiece, newDraft, pieceAt, removePiece, setFloor, undo } from '../src/core/layout-draft';

const coffeeIndex = defaultLayout().furniture.findIndex((p) => p.kind === 'coffee');

describe('the editor draft', () => {
  it('starts from a layout with nothing to undo', () => {
    const d = newDraft(defaultLayout());
    expect(d.layout).toEqual(defaultLayout());
    expect(canUndo(d)).toBe(false);
  });

  it('moves a piece without touching the original layout, and undoes it', () => {
    const start = defaultLayout();
    const d = movePiece(newDraft(start), coffeeIndex, 15, 16);
    expect(d.layout.furniture[coffeeIndex]).toMatchObject({ kind: 'coffee', x: 15, y: 16 });
    expect(start.furniture[coffeeIndex]).toMatchObject({ x: 2, y: 19 });
    expect(undo(d).layout).toEqual(start);
  });

  it('adds and removes pieces', () => {
    const added = addPiece(newDraft(defaultLayout()), { kind: 'plant', x: 20, y: 20 });
    expect(added.layout.furniture.at(-1)).toEqual({ kind: 'plant', x: 20, y: 20 });
    const removed = removePiece(added, added.layout.furniture.length - 1);
    expect(removed.layout.furniture).toEqual(defaultLayout().furniture);
    expect(undo(undo(removed)).layout).toEqual(defaultLayout());
  });

  it('carries whatever stands inside a glass pod along with it', () => {
    const pod = defaultLayout().furniture.findIndex((p) => p.kind === 'pod');
    const table = defaultLayout().furniture.findIndex((p) => p.kind === 'roundTable');
    const d = movePiece(newDraft(defaultLayout()), pod, 20, 10);
    expect(d.layout.furniture[pod]).toMatchObject({ x: 20, y: 10 });
    expect(d.layout.furniture[table]).toMatchObject({ x: 21, y: 11 });
  });

  it('repaints a room floor, and clears it when set back to the shipped floor', () => {
    const d = setFloor(newDraft(defaultLayout()), 'Library', 'iso-floor-oak');
    expect(d.layout.floors).toEqual({ Library: 'iso-floor-oak' });
    expect(setFloor(d, 'Library', 'iso-floor-carpet-forest').layout.floors).toEqual({});
  });

  it('picks the piece under a tile, preferring a table over the pod around it', () => {
    const layout = defaultLayout();
    expect(pieceAt(layout, 3, 19)).toBe(coffeeIndex);
    expect(layout.furniture[pieceAt(layout, 32, 28)!]!.kind).toBe('roundTable');
    expect(layout.furniture[pieceAt(layout, 31, 27)!]!.kind).toBe('pod');
    expect(pieceAt(layout, 20, 20)).toBeNull();
  });

  it('keeps a bounded history', () => {
    let d = newDraft(defaultLayout());
    for (let i = 0; i < 300; i++) d = movePiece(d, coffeeIndex, 2 + (i % 2), 19);
    expect(d.past.length).toBeLessThanOrEqual(100);
  });
});
