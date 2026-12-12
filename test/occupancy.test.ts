import { describe, expect, it } from 'vitest';
import { entrySpot, nearestFree } from '../src/core/occupancy';
import type { Tile } from '../src/core/path';

const wall = (t: Tile): boolean => t.x < 0 || t.y < 0 || t.x > 5 || t.y > 5 || (t.x === 2 && t.y < 4);
const at = (...ts: Tile[]) => (t: Tile): boolean => ts.some((u) => u.x === t.x && u.y === t.y);

describe('nearestFree', () => {
  it('keeps a free tile', () => {
    expect(nearestFree({ x: 1, y: 1 }, wall, () => false)).toEqual({ x: 1, y: 1 });
  });

  it('steps to the nearest tile nobody holds, never into a wall', () => {
    const got = nearestFree({ x: 1, y: 1 }, wall, at({ x: 1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 0 }));
    expect(got).toEqual({ x: 1, y: 2 });
  });

  it('walks round walls rather than through them', () => {
    const taken = (t: Tile): boolean => t.x < 2;
    expect(nearestFree({ x: 1, y: 1 }, wall, taken)).toEqual({ x: 2, y: 4 });
  });

  it('gives up beyond its reach', () => {
    expect(nearestFree({ x: 0, y: 0 }, wall, () => true, 3)).toBeNull();
  });
});

describe('entrySpot', () => {
  const door = { x: 3, y: 5 };
  it('waits outside while someone holds the door', () => {
    expect(entrySpot(door, door, wall, at(door))).toBeNull();
    expect(entrySpot(door, door, wall, () => false)).toEqual(door);
  });

  it('puts someone appearing elsewhere on the nearest free tile', () => {
    expect(entrySpot({ x: 4, y: 4 }, door, wall, at({ x: 4, y: 4 }))).not.toEqual({ x: 4, y: 4 });
  });
});
