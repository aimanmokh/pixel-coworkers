import { describe, expect, it } from 'vitest';
import {
  addFootprintRect, opCommand, pickEntrance, removeFootprintRect, resizeSide, rotateBuilding, setEntrance, setFootprintPolygon,
  type OpResult,
} from '../src/core/editor/building-ops';
import { holesOf, isConnected, tilesOf } from '../src/core/editor/polygon';
import {
  defaultDoc, docIssues, execute, newHistory, ROTATIONS, streetEdge, streetSide, undo, type LayoutDoc,
} from '../src/core/layout-doc';
import { boxDoc, rect } from './helpers/building-docs';

function ok(r: OpResult): LayoutDoc {
  if (!r.ok) throw new Error(r.reason);
  return r.doc;
}

const STRUCTURAL = new Set(['footprint-span', 'footprint-split', 'footprint-hole', 'room-outside', 'wall-outside', 'doorway-off-wall', 'window-not-outer', 'entrance-not-street']);
const structural = (doc: LayoutDoc): string[] => docIssues(doc).filter((i) => STRUCTURAL.has(i.code)).map((i) => i.code);
const onStreet = (doc: LayoutDoc): boolean => streetEdge(doc).some((t) => t.x === doc.entrance.x && t.y === doc.entrance.y);

describe('footprint: adding rects', () => {
  it('grows the building and keeps everything valid', () => {
    const doc = ok(addFootprintRect(boxDoc(), rect(11, 2, 4, 4)));
    expect(tilesOf(doc.footprint).size).toBe(80 + 16);
    expect(structural(doc)).toEqual([]);
  });

  it('refuses a rect that does not touch the building', () => {
    const r = addFootprintRect(boxDoc(), rect(13, 2, 2, 2));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/one piece/);
  });

  it('refuses a courtyard and a building over 64 tiles', () => {
    const u = ok(removeFootprintRect(boxDoc(), rect(4, 2, 2, 3)));
    expect(addFootprintRect(u, rect(4, 2, 2, 1)).ok).toBe(false);
    expect(addFootprintRect(boxDoc(), rect(11, 2, 60, 1)).ok).toBe(false);
  });

  it('drops windows on edges that became inside walls', () => {
    const doc = ok(addFootprintRect(boxDoc(), rect(1, 1, 3, 1)));
    expect(structural(doc)).toEqual([]);
    expect(doc.windows).toEqual([{ x: 4, y: 2, len: 1, side: 'north' }]);
  });

  it('moves the plan when the building grows past the top or left of the plan', () => {
    const doc = ok(addFootprintRect(boxDoc(), rect(-3, 2, 4, 3)));
    const xs = doc.footprint.map((r) => r.x);
    expect(Math.min(...xs)).toBe(1);
    expect(doc.rooms[0]!.rects[0]!.x).toBe(5);
    expect(doc.entrance).toEqual({ x: 9, y: 9 });
    expect(structural(doc)).toEqual([]);
  });

  it('is a no-op (the same document) when nothing changes', () => {
    const doc = boxDoc();
    const r = addFootprintRect(doc, rect(2, 3, 2, 2));
    expect(r.ok && r.doc).toBe(doc);
  });
});

describe('footprint: removing rects', () => {
  it('clips rooms, walls, doorways and windows to what is left', () => {
    const doc = ok(removeFootprintRect(boxDoc(), rect(6, 2, 5, 8)));
    expect(doc.rooms.map((r) => r.rects)).toEqual([[rect(1, 2, 5, 4)], [rect(1, 7, 5, 3)]]);
    expect(doc.walls).toEqual([{ x: 1, y: 6, len: 5, axis: 'x', kind: 'wall' }]);
    expect(doc.doorways).toEqual([{ x: 5, y: 6 }]);
    expect(doc.windows).toEqual([{ x: 2, y: 2, len: 3, side: 'north' }]);
    expect(structural(doc)).toEqual([]);
  });

  it('drops a room with nothing left and says so', () => {
    const r = removeFootprintRect(boxDoc(), rect(1, 2, 10, 5));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.doc.rooms.map((x) => x.id)).toEqual(['lobby']);
    expect(r.notes.join(' ')).toMatch(/Work/);
  });

  it('moves the entrance onto the street edge when its tile goes', () => {
    const doc = ok(removeFootprintRect(boxDoc(), rect(4, 9, 3, 1)));
    expect(onStreet(doc)).toBe(true);
    expect(structural(doc)).toEqual([]);
  });

  it('refuses to split the building or remove all of it', () => {
    expect(removeFootprintRect(boxDoc(), rect(5, 2, 1, 8)).ok).toBe(false);
    expect(removeFootprintRect(boxDoc(), rect(0, 0, 20, 20)).ok).toBe(false);
  });
});

describe('footprint: resizing a side and drawing a polygon', () => {
  it('pushes the street side out and the entrance follows', () => {
    const doc = ok(resizeSide(boxDoc(), 'south', 2));
    expect(tilesOf(doc.footprint).size).toBe(100);
    expect(doc.entrance.y).toBe(11);
    expect(structural(doc)).toEqual([]);
  });

  it('pulls a side in', () => {
    const doc = ok(resizeSide(boxDoc(), 'east', -3));
    expect(doc.footprint).toEqual([rect(1, 2, 7, 8)]);
  });

  it('keeps an L an L when its long side grows', () => {
    const L = ok(removeFootprintRect(boxDoc(), rect(6, 2, 5, 4)));
    const grown = ok(resizeSide(L, 'north', 1));
    expect(tilesOf(grown.footprint).size).toBe(tilesOf(L.footprint).size + 5);
  });

  it('sets the footprint from corner points', () => {
    const doc = ok(setFootprintPolygon(boxDoc(), [{ x: 1, y: 2 }, { x: 11, y: 2 }, { x: 11, y: 10 }, { x: 1, y: 10 }]));
    expect(doc.footprint).toEqual([rect(1, 2, 10, 8)]);
    expect(setFootprintPolygon(boxDoc(), [{ x: 1, y: 2 }, { x: 5, y: 5 }, { x: 1, y: 5 }]).ok).toBe(false);
  });

  it('never leaves a split or holed footprint (random edits)', () => {
    let doc = boxDoc();
    let seed = 7;
    const rnd = (n: number): number => ((seed = (seed * 1103515245 + 12345) % 2147483648) % n);
    for (let i = 0; i < 60; i++) {
      const r = rect(rnd(16), rnd(14), 1 + rnd(5), 1 + rnd(5));
      const res = rnd(2) === 0 ? addFootprintRect(doc, r) : removeFootprintRect(doc, r);
      if (res.ok) doc = res.doc;
      const tiles = tilesOf(doc.footprint);
      expect(isConnected(tiles)).toBe(true);
      expect(holesOf(tiles)).toEqual([]);
      expect(structural(doc)).toEqual([]);
    }
  });
});

describe('the entrance', () => {
  it('goes only on the street edge', () => {
    expect(ok(setEntrance(boxDoc(), { x: 2, y: 9 })).entrance).toEqual({ x: 2, y: 9 });
    expect(setEntrance(boxDoc(), { x: 2, y: 8 }).ok).toBe(false);
    expect(setEntrance(boxDoc(), { x: 2, y: 2 }).ok).toBe(false);
  });

  it('prefers the lobby, then the middle', () => {
    expect(pickEntrance(boxDoc())).toEqual({ x: 5, y: 9 });
  });

  it('prefers a tile inside a room to bare floor nobody has assigned', () => {
    const doc = { ...boxDoc(), rooms: [{ id: 'side', name: 'Side', type: 'work' as const, rects: [rect(8, 7, 3, 3)], floor: 'iso-floor-oak' }] };
    expect(pickEntrance(doc)).toEqual({ x: 8, y: 9 });
  });

  it('takes the free tile nearest the middle of the street side, not the middle of the free ones', () => {
    const doc = { ...boxDoc(), rooms: [], furniture: [{ id: 'p1', kind: 'plant' as const, x: 1, y: 9 }, { id: 'p2', kind: 'plant' as const, x: 2, y: 9 }, { id: 'p3', kind: 'plant' as const, x: 3, y: 9 }] };
    expect(pickEntrance(doc)).toEqual({ x: 5, y: 9 });
  });
});

describe('rotating the building', () => {
  it('moves the entrance to the new street side in the same step, for every orientation', () => {
    for (const o of ROTATIONS) {
      const doc = ok(rotateBuilding(boxDoc(), o));
      expect(doc.orientation).toBe(o);
      expect(onStreet(doc)).toBe(true);
      expect(structural(doc)).toEqual([]);
    }
    const east = ok(rotateBuilding(boxDoc(), 90));
    expect(streetSide(90)).toBe('east');
    expect(east.entrance.x).toBe(10);
  });

  it('is one undo step', () => {
    const h = execute(newHistory(boxDoc()), opCommand('Rotate building', (d) => rotateBuilding(d, 180)));
    expect(h.doc.orientation).toBe(180);
    expect(h.undo).toHaveLength(1);
    expect(undo(h).doc).toStrictEqual(boxDoc());
  });

  it('re-homes the planning wall onto a tall wall, or says why not', () => {
    const notes: Record<number, string> = {};
    for (const o of ROTATIONS) {
      const r = rotateBuilding(defaultDoc(), o);
      expect(r.ok).toBe(true);
      if (!r.ok) continue;
      notes[o] = r.notes.join(' ');
      const board = docIssues(r.doc).filter((i) => i.severity === 'error' && i.piece === 'p13');
      if (board.length > 0) expect(notes[o]).toMatch(/no free tall wall/);
      else expect(notes[o]).not.toMatch(/no free tall wall/);
    }
    // 90 puts the plan's left wall at the back, where the board already hangs; 270 needs a move
    expect(notes[90]).toBe('');
    expect(notes[270]).toMatch(/moved onto a tall wall/);
  });
});
