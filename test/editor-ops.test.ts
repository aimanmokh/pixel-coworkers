import { describe, expect, it } from 'vitest';
import {
  addPiece, deletePieces, duplicatePieces, movePieces, newPieceId, pieceAt, piecesIn, ridersOf, rotatePieces, setPieceProps, setRoomFloor,
} from '../src/core/editor/ops';
import { defaultDoc, type LayoutDoc, type PieceDoc } from '../src/core/layout-doc';

const base = (furniture: PieceDoc[]): LayoutDoc => ({ ...defaultDoc(), furniture });
const doc = base([
  { id: 'a', kind: 'desk', x: 4, y: 10 },
  { id: 'b', kind: 'plant', x: 9, y: 10 },
  { id: 'pod', kind: 'pod', x: 12, y: 12, w: 5, h: 5 },
  { id: 'in', kind: 'huddleTable', x: 14, y: 14 },
]);
const byId = (d: LayoutDoc, id: string): PieceDoc => d.furniture.find((p) => p.id === id)!;

describe('piece ids', () => {
  it('are fresh and short', () => {
    expect(newPieceId(doc)).toBe('p1');
    expect(newPieceId(base([{ id: 'p1', kind: 'plant', x: 1, y: 2 }, { id: 'p7', kind: 'plant', x: 2, y: 2 }]))).toBe('p8');
  });
});

describe('document operations', () => {
  it('add, delete and never mutate', () => {
    const frozen = Object.freeze(doc);
    const added = addPiece(frozen, { id: 'n', kind: 'plant', x: 2, y: 3 });
    expect(added.furniture.map((p) => p.id)).toEqual(['a', 'b', 'pod', 'in', 'n']);
    expect(deletePieces(added, ['a', 'n']).furniture.map((p) => p.id)).toEqual(['b', 'pod', 'in']);
    expect(deletePieces(doc, ['zzz'])).toBe(doc);
  });

  it('move pieces and what stands inside a pod with it, and stay inside the plan frame', () => {
    const moved = movePieces(doc, ['pod'], 2, -1);
    expect(byId(moved, 'pod')).toMatchObject({ x: 14, y: 11 });
    expect(byId(moved, 'in')).toMatchObject({ x: 16, y: 13 });
    expect(byId(moved, 'a')).toBe(byId(doc, 'a'));
    expect(ridersOf(doc, ['pod'])).toEqual(['in']);
    expect(byId(movePieces(doc, ['a'], -50, 0), 'a').x).toBe(0);
    expect(movePieces(doc, ['a'], 0, 0)).toBe(doc);
  });

  it('turn a single piece about its centre and back again', () => {
    const once = rotatePieces(doc, ['a'], 90);
    expect(byId(once, 'a')).toEqual({ id: 'a', kind: 'desk', x: 5, y: 9, rot: 90 });
    const back = rotatePieces(once, ['a'], 270);
    expect(byId(back, 'a')).toEqual(byId(doc, 'a'));
    const four = [90, 90, 90, 90].reduce<LayoutDoc>((d) => rotatePieces(d, ['a'], 90), doc);
    expect(byId(four, 'a')).toEqual(byId(doc, 'a'));
  });

  it('turn a group about the group, keeping pieces apart', () => {
    const turned = rotatePieces(doc, ['a', 'b'], 180);
    expect(byId(turned, 'a')).toMatchObject({ x: 7, y: 10, rot: 180 });
    expect(byId(turned, 'b')).toMatchObject({ x: 4, y: 10 });
    expect(byId(turned, 'b').rot).toBeUndefined();
  });

  it('leave pieces that do not turn as they are, so no undo step is made (QA-22)', () => {
    expect(rotatePieces(doc, ['b'], 90)).toBe(doc);
    expect(rotatePieces(doc, ['pod'], 90)).toBe(doc);
    const board = base([{ id: 'w', kind: 'whiteboard', x: 4, y: 10 }, { id: 'a', kind: 'desk', x: 10, y: 10 }]);
    const both = rotatePieces(board, ['w', 'a'], 90);
    expect(byId(both, 'w')).not.toHaveProperty('rot');
    expect([byId(both, 'w').w ?? 5, byId(both, 'w').h ?? 1]).toEqual([5, 1]);
    expect(byId(both, 'a').rot).toBe(90);
  });

  it('duplicate with fresh ids next to the originals', () => {
    const { doc: next, ids } = duplicatePieces(doc, ['a', 'b'], 0, 2);
    expect(ids).toEqual(['p1', 'p2']);
    expect(byId(next, 'p1')).toEqual({ id: 'p1', kind: 'desk', x: 4, y: 12 });
    expect(byId(next, 'p2')).toEqual({ id: 'p2', kind: 'plant', x: 9, y: 12 });
  });

  it('set props and drop defaults', () => {
    const table = base([{ id: 't', kind: 'table', x: 4, y: 10 }]);
    expect(byId(setPieceProps(table, 't', { chairs: true }), 't').chairs).toBe(true);
    expect(byId(setPieceProps(setPieceProps(table, 't', { chairs: true }), 't', { chairs: false }), 't')).toEqual({ id: 't', kind: 'table', x: 4, y: 10 });
    expect(byId(setPieceProps(table, 't', { rot: 0 }), 't')).toEqual({ id: 't', kind: 'table', x: 4, y: 10 });
    expect(setPieceProps(table, 'nope', { chairs: true })).toBe(table);
  });

  it('paint a room, dropping a colour override', () => {
    const room = doc.rooms[0]!;
    const painted = setRoomFloor(doc, room.id, 'iso-floor-oak');
    expect(painted.rooms[0]).toMatchObject({ floor: 'iso-floor-oak' });
    expect(painted.rooms[0]!.colour).toBeUndefined();
    expect(setRoomFloor(doc, 'none', 'iso-floor-oak')).toBe(doc);
  });
});

describe('hit tests in the plan frame', () => {
  it('pick the piece on a tile, something in a pod over the pod', () => {
    expect(pieceAt(doc, { x: 5, y: 10 })).toBe('a');
    expect(pieceAt(doc, { x: 14, y: 14 })).toBe('in');
    expect(pieceAt(doc, { x: 12, y: 12 })).toBe('pod');
    expect(pieceAt(doc, { x: 1, y: 1 })).toBeNull();
  });

  it('find pieces touching a box (rubber band)', () => {
    expect(piecesIn(doc, { x: 3, y: 9, w: 7, h: 2 })).toEqual(['a', 'b']);
    expect(piecesIn(doc, { x: 0, y: 0, w: 1, h: 1 })).toEqual([]);
  });
});
