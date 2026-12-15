import { describe, expect, it } from 'vitest';
import { findPath } from '../src/core/path';

describe('a path grid with its corner off zero', () => {
  const grid = { w: 10, h: 6, origin: { x: -5, y: -2 }, blocked: (x: number, y: number) => x === 0 && y !== 3 };

  it('walks tiles with negative coordinates, round what is in the way', () => {
    const path = findPath(grid, { x: -5, y: -2 }, { x: 4, y: -2 })!;
    expect(path.at(-1)).toEqual({ x: 4, y: -2 });
    expect(path).toContainEqual({ x: 0, y: 3 });
    expect(path).toHaveLength(19);
  });

  it('never leaves the grid', () => {
    expect(findPath({ ...grid, h: 4 }, { x: -5, y: -2 }, { x: 4, y: -2 })).toBeNull();
  });
});
