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
});
