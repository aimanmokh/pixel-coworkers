import { describe, expect, it } from 'vitest';
import { MAIN } from '../src/core/floors/main';
import { wallSegments } from '../src/core/office';
import { wallTileFloors } from '../src/core/floor-halves';

/** A tiny map: rooms by letter, '|' a wall along y, '-' a wall along x, '+' a junction (along y). */
function world(rows: string[]): { room: (x: number, y: number) => string | undefined; axis: (x: number, y: number) => 'x' | 'y' | undefined } {
  const at = (x: number, y: number): string => rows[y]?.[x] ?? ' ';
  return {
    room: (x, y) => (/[A-Z]/.test(at(x, y)) ? at(x, y) : undefined),
    axis: (x, y) => (at(x, y) === '-' ? 'x' : at(x, y) === '|' || at(x, y) === '+' ? 'y' : undefined),
  };
}
const rooms = (q: ReturnType<typeof wallTileFloors>): string => q.map((p) => p.room ?? '?').join('');

describe('floor under a wall tile (quadrants back-left, back-right, front-left, front-right)', () => {
  it('splits a wall along y between the rooms on its two sides', () => {
    const w = world(['A|B', 'A|B', 'A|B']);
    expect(rooms(wallTileFloors(1, 1, 'y', w.room))).toBe('ABAB');
  });

  it('splits a wall along x between the rooms behind and in front', () => {
    const w = world(['AAA', '---', 'BBB']);
    expect(rooms(wallTileFloors(1, 1, 'x', w.room))).toBe('AABB');
  });

  it('fills a T-junction from the rooms round it', () => {
    // Library | wall | Archive above, Boss below: the junction tile takes the room of each corner.
    const w = world(['L|A', 'L+-', 'L|B']);
    expect(rooms(wallTileFloors(1, 1, 'y', w.room))).toBe('LALB');
  });

  it('leaves a quadrant with no room near it empty (the caller paints the default floor)', () => {
    const w = world(['   ', ' | ', '   ']);
    expect(rooms(wallTileFloors(1, 1, 'y', w.room))).toBe('????');
  });

  it('gives every wall tile of the shipped office a room on each side (no bare strips of oak)', () => {
    const roomAt = (x: number, y: number): string | undefined =>
      MAIN.rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h))?.name;
    for (const wall of wallSegments(MAIN.wallRuns, MAIN.doorways)) {
      if (roomAt(wall.x, wall.y)) continue;
      const q = wallTileFloors(wall.x, wall.y, wall.axis, roomAt);
      expect(q.every((p) => p.room !== undefined), `wall ${wall.x},${wall.y}`).toBe(true);
    }
  });
});
