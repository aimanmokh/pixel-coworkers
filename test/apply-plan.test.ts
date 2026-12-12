import { afterEach, describe, expect, it } from 'vitest';
import * as building from '../src/core/building';
import { DEFAULT_PIECES, MAIN, MAIN_SHELL } from '../src/core/floors/main';
import type { PlacedPiece } from '../src/core/pieces';
import { planFromPieces } from '../src/core/plan-derive';

const without = (kind: PlacedPiece['kind']): PlacedPiece[] => DEFAULT_PIECES.filter((p) => p.kind !== kind);

describe('applying a new plan', () => {
  afterEach(() => building.applyPlan(MAIN));

  it('recomputes the grid, slots, desks and seats in place', () => {
    const grid = building.GRID;
    expect(grid.blocked(2, 19)).toBe(true);
    building.applyPlan(planFromPieces(MAIN_SHELL, [...without('coffee'), { kind: 'coffee', x: 15, y: 16 }]));
    expect(building.GRID).toBe(grid);
    expect(grid.blocked(2, 19)).toBe(false);
    expect(grid.blocked(15, 16)).toBe(true);
    expect(building.SLOTS.coffee[0]).toEqual({ x: 16, y: 17, face: 'up' });
    expect(building.FLOORS[0]!.furniture.some((f) => f.kind === 'coffee' && f.rect.x === 15)).toBe(true);
  });

  it('follows the desks, the boss chair and the whiteboard', () => {
    building.applyPlan(
      planFromPieces(MAIN_SHELL, [
        ...without('desk').filter((p) => p.kind !== 'bossDesk' && p.kind !== 'whiteboard'),
        ...[4, 7, 10, 13].map((y) => ({ kind: 'desk' as const, x: 10, y })),
        { kind: 'bossDesk', x: 25, y: 4 },
        { kind: 'whiteboard', x: 9, y: 2 },
      ]),
    );
    expect(building.DESKS).toHaveLength(4);
    expect(building.BOSS_SEAT).toEqual({ x: 26, y: 3 });
    expect(building.WHITEBOARD.x).toBe(8);
    expect(building.HIRE_SEATS.length).toBeGreaterThan(50);
  });

  it('drops standing spots that furniture now covers', () => {
    building.applyPlan(planFromPieces(MAIN_SHELL, [...DEFAULT_PIECES, { kind: 'plant', x: 30, y: 25 }]));
    expect(building.STANDING.some((s) => s.x === 30 && s.y === 25)).toBe(false);
  });

  it('goes back to the default office', () => {
    building.applyPlan(planFromPieces(MAIN_SHELL, without('coffee').concat({ kind: 'coffee', x: 15, y: 16 })));
    building.applyPlan(MAIN);
    expect(building.GRID.blocked(2, 19)).toBe(true);
    expect(building.SLOTS.coffee[0]).toEqual({ x: 3, y: 20, face: 'up' });
    expect(building.ROOM_SIGNS.length).toBeGreaterThanOrEqual(10);
  });
});
