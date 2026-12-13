import { describe, expect, it } from 'vitest';
import {
  holesOf, isConnected, outerEdges, polygonToRects, rectsOf, runsOf, spanOf, subtractRect, tileKey, tilesOf, unionRect,
} from '../src/core/editor/polygon';
import type { Rect } from '../src/core/office';

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const sorted = (s: ReadonlySet<string>): string[] => [...s].sort();

describe('tile sets and rects', () => {
  it('turns rects into tiles and back, merging rows into as few rects as rows allow', () => {
    const tiles = tilesOf([r(0, 0, 3, 2), r(1, 1, 3, 2)]);
    expect(tiles.size).toBe(3 * 2 + 3 * 2 - 2);
    const back = rectsOf(tiles);
    expect(sorted(tilesOf(back))).toEqual(sorted(tiles));
    expect(rectsOf(tilesOf([r(2, 3, 4, 5)]))).toEqual([r(2, 3, 4, 5)]);
  });

  it('decomposes an L-shape into two rects', () => {
    const L = tilesOf([r(0, 0, 2, 4), r(2, 2, 3, 2)]);
    expect(rectsOf(L)).toEqual([r(0, 0, 2, 2), r(0, 2, 5, 2)]);
  });

  it('adds and removes rects', () => {
    const base = tilesOf([r(0, 0, 4, 4)]);
    expect(unionRect(base, r(4, 0, 2, 2)).size).toBe(20);
    expect(subtractRect(base, r(0, 0, 2, 2)).size).toBe(12);
    expect(subtractRect(base, r(0, 0, 2, 2)).has(tileKey({ x: 0, y: 0 }))).toBe(false);
  });

  it('measures the span on both axes', () => {
    expect(spanOf(tilesOf([r(3, 4, 5, 2)]))).toEqual({ w: 5, h: 2 });
    expect(spanOf(new Set())).toEqual({ w: 0, h: 0 });
  });
});

describe('connectivity and holes', () => {
  it('knows one piece from two', () => {
    expect(isConnected(tilesOf([r(0, 0, 2, 2), r(2, 0, 2, 2)]))).toBe(true);
    expect(isConnected(tilesOf([r(0, 0, 2, 2), r(3, 0, 2, 2)]))).toBe(false);
    // Touching only at a corner is not joined
    expect(isConnected(tilesOf([r(0, 0, 1, 1), r(1, 1, 1, 1)]))).toBe(false);
    expect(isConnected(new Set())).toBe(false);
  });

  it('finds a courtyard and nothing in a U', () => {
    const ring = subtractRect(tilesOf([r(0, 0, 5, 5)]), r(2, 2, 1, 1));
    expect(holesOf(ring)).toEqual([{ x: 2, y: 2 }]);
    const u = subtractRect(tilesOf([r(0, 0, 5, 5)]), r(2, 0, 1, 3));
    expect(holesOf(u)).toEqual([]);
  });
});

describe('polygonToRects', () => {
  it('fills an orthogonal polygon given by its corner points', () => {
    // An L: 4 wide at the bottom, 2 wide at the top, 4 tall
    const rects = polygonToRects([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 2 }, { x: 4, y: 2 }, { x: 4, y: 4 }, { x: 0, y: 4 }]);
    expect(rects).toEqual([r(0, 0, 2, 2), r(0, 2, 4, 2)]);
  });

  it('works whichever way round the points go', () => {
    const cw = polygonToRects([{ x: 1, y: 1 }, { x: 4, y: 1 }, { x: 4, y: 3 }, { x: 1, y: 3 }]);
    const ccw = polygonToRects([{ x: 1, y: 1 }, { x: 1, y: 3 }, { x: 4, y: 3 }, { x: 4, y: 1 }]);
    expect(cw).toEqual([r(1, 1, 3, 2)]);
    expect(ccw).toEqual(cw);
  });

  it('refuses a diagonal edge or too few points', () => {
    expect(polygonToRects([{ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }])).toBeNull();
    expect(polygonToRects([{ x: 0, y: 0 }, { x: 2, y: 0 }])).toBeNull();
  });
});

describe('edges and runs', () => {
  it('lists the outer edges of a shape by side', () => {
    const edges = outerEdges(tilesOf([r(0, 0, 2, 1)]));
    expect(edges.filter((e) => e.side === 'north').map((e) => e.tile)).toEqual([{ x: 0, y: 0 }, { x: 1, y: 0 }]);
    expect(edges).toHaveLength(6);
  });

  it('groups tiles in a line into runs', () => {
    expect(runsOf([{ x: 3, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 6, y: 1 }], 'x')).toEqual([
      { x: 1, y: 1, len: 3 }, { x: 6, y: 1, len: 1 },
    ]);
    expect(runsOf([{ x: 0, y: 5 }, { x: 0, y: 4 }, { x: 2, y: 4 }], 'y')).toEqual([{ x: 0, y: 4, len: 2 }, { x: 2, y: 4, len: 1 }]);
  });
});
