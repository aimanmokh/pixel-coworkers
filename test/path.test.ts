import { describe, expect, it } from 'vitest';
import { findPath, type Grid } from '../src/core/path';

function grid(rows: string[]): Grid {
  return {
    w: rows[0]!.length,
    h: rows.length,
    blocked: (x, y) => rows[y]?.[x] !== '.',
  };
}

describe('findPath', () => {
  it('returns an empty path when already there', () => {
    expect(findPath(grid(['...']), { x: 1, y: 0 }, { x: 1, y: 0 })).toEqual([]);
  });

  it('walks around obstacles with the shortest route', () => {
    const g = grid(['.....', '.###.', '.....']);
    const path = findPath(g, { x: 0, y: 1 }, { x: 4, y: 1 });
    expect(path).not.toBeNull();
    expect(path!.length).toBe(6);
    expect(path!.at(-1)).toEqual({ x: 4, y: 1 });
    for (const p of path!) expect(g.blocked(p.x, p.y)).toBe(false);
  });

  it('returns null when the goal is unreachable or blocked', () => {
    expect(findPath(grid(['.#.']), { x: 0, y: 0 }, { x: 2, y: 0 })).toBeNull();
    expect(findPath(grid(['..#']), { x: 0, y: 0 }, { x: 2, y: 0 })).toBeNull();
  });

  it('rides a link (a lift) between two otherwise separate areas', () => {
    const grid = {
      w: 5,
      h: 7,
      blocked: (_x: number, y: number) => y === 3,
      links: (x: number, y: number) => (x === 4 && y === 0 ? [{ x: 4, y: 6 }] : x === 4 && y === 6 ? [{ x: 4, y: 0 }] : []),
      linkCost: 5,
    };
    const path = findPath(grid, { x: 0, y: 0 }, { x: 0, y: 6 });
    expect(path).not.toBeNull();
    expect(path).toContainEqual({ x: 4, y: 6 });
    expect(path!.at(-1)).toEqual({ x: 0, y: 6 });
  });

  it('prefers walking over a link when walking is shorter', () => {
    const grid = { w: 5, h: 3, blocked: () => false, links: (x: number, y: number) => (x === 0 && y === 0 ? [{ x: 4, y: 2 }] : []), linkCost: 20 };
    expect(findPath(grid, { x: 0, y: 0 }, { x: 4, y: 2 })).toHaveLength(6);
  });

  it('walks round a costly tile (a chair) when the way round is short, but still ends on it', () => {
    const rows = ['...', '...', '...'];
    const g: Grid = { ...grid(rows), stepCost: (x, y) => (x === 1 && y === 1 ? 4 : 0) };
    const through = findPath(g, { x: 1, y: 0 }, { x: 1, y: 2 });
    expect(through!.some((t) => t.x === 1 && t.y === 1)).toBe(false);
    expect(through!.length).toBe(4);
    expect(findPath(g, { x: 1, y: 0 }, { x: 1, y: 1 })).toEqual([{ x: 1, y: 1 }]);
  });

  it('crosses a costly tile when it is the only way', () => {
    const g: Grid = { ...grid(['...']), stepCost: (x) => (x === 1 ? 4 : 0) };
    expect(findPath(g, { x: 0, y: 0 }, { x: 2, y: 0 })).toEqual([{ x: 1, y: 0 }, { x: 2, y: 0 }]);
  });
});
