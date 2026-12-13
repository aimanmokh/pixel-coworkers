import { describe, expect, it } from 'vitest';
import { addPiece, canUndo, movePiece, newDraft, pieceAt, removePiece, setChairs, setFloor, undo } from '../src/core/layout-draft';
import type { LayoutFile } from '../src/core/layout-file';
import { TINY_PIECES, TINY_SHELL } from './helpers/tiny-office';

const START: LayoutFile = { version: 2, building: 'Tiny', furniture: TINY_PIECES, floors: {} };
const coffee = TINY_PIECES.findIndex((p) => p.kind === 'coffee');
const withPod: LayoutFile = { ...START, furniture: [...TINY_PIECES, { kind: 'pod', x: 17, y: 4 }, { kind: 'roundTable', x: 18, y: 5, chairs: true }] };
const pod = TINY_PIECES.length;

describe('the editor draft', () => {
  it('starts from a layout with nothing to undo', () => {
    const d = newDraft(START);
    expect(d.layout).toBe(START);
    expect(canUndo(d)).toBe(false);
    expect(undo(d)).toBe(d);
  });

  it('moves a piece without touching the original layout, and undoes it', () => {
    const d = movePiece(newDraft(START), coffee, 1, 3);
    expect(d.layout.furniture[coffee]).toMatchObject({ kind: 'coffee', x: 1, y: 3 });
    expect(START.furniture[coffee]).toMatchObject({ x: 15, y: 10 });
    expect(undo(d).layout).toEqual(START);
  });

  it('adds and removes pieces', () => {
    const added = addPiece(newDraft(START), { kind: 'plant', x: 20, y: 2 });
    expect(added.layout.furniture.at(-1)).toEqual({ kind: 'plant', x: 20, y: 2 });
    const removed = removePiece(added, added.layout.furniture.length - 1);
    expect(removed.layout.furniture).toEqual(START.furniture);
    expect(undo(undo(removed)).layout).toEqual(START);
  });

  it('carries whatever stands inside a glass pod along with it', () => {
    const d = movePiece(newDraft(withPod), pod, 1, 1);
    expect(d.layout.furniture[pod]).toMatchObject({ x: 1, y: 1 });
    expect(d.layout.furniture[pod + 1]).toMatchObject({ x: 2, y: 2 });
    expect(d.layout.furniture[0]).toEqual(TINY_PIECES[0]);
  });

  it('repaints a room floor, and clears it when set back to the shipped floor', () => {
    const d = setFloor(newDraft(START), 'Work', 'iso-floor-oak', TINY_SHELL);
    expect(d.layout.floors).toEqual({ Work: 'iso-floor-oak' });
    expect(setFloor(d, 'Work', 'iso-floor-carpet-sage', TINY_SHELL).layout.floors).toEqual({});
  });

  it('picks the piece under a tile, preferring a table over the pod around it', () => {
    expect(pieceAt(START, 16, 10)).toBe(coffee);
    expect(withPod.furniture[pieceAt(withPod, 18, 5)!]!.kind).toBe('roundTable');
    expect(pieceAt(withPod, 17, 4)).toBe(pod);
    expect(pieceAt(START, 10, 10)).toBeNull();
  });

  it('puts chairs round a table or takes them away', () => {
    const table = withPod.furniture.length - 1;
    const off = setChairs(newDraft(withPod), table, false);
    expect(off.layout.furniture[table]).not.toHaveProperty('chairs');
    expect(setChairs(off, table, true).layout.furniture[table]).toMatchObject({ chairs: true });
  });

  it('keeps a bounded history', () => {
    let d = newDraft(START);
    for (let i = 0; i < 300; i++) d = movePiece(d, coffee, 15 + (i % 2), 10);
    expect(d.past.length).toBeLessThanOrEqual(100);
  });
});
