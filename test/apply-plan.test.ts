import { afterEach, describe, expect, it } from 'vitest';
import * as building from '../src/core/building';
import { MAIN } from '../src/core/floors/main';
import type { PlacedPiece } from '../src/core/pieces';
import { planFromPieces } from '../src/core/plan-derive';
import { TINY_PIECES, TINY_SHELL } from './helpers/tiny-office';

const tiny = (pieces: readonly PlacedPiece[] = TINY_PIECES): ReturnType<typeof planFromPieces> => planFromPieces(TINY_SHELL, pieces);
const moveKind = (kind: PlacedPiece['kind'], x: number, y: number): PlacedPiece[] => TINY_PIECES.map((p) => (p.kind === kind ? { ...p, x, y } : p));

describe('applying a new plan', () => {
  afterEach(() => building.applyPlan(MAIN));

  it('recomputes the grid, door, slots, desks and signs, keeping GRID itself', () => {
    const grid = building.GRID;
    building.applyPlan(tiny());
    expect(building.GRID).toBe(grid);
    expect(building.FLOORS[0]!.name).toBe('Tiny');
    expect(building.DOOR).toEqual({ x: 16, y: 8 });
    expect(grid.blocked(15, 10)).toBe(true);
    expect(grid.blocked(11, 3)).toBe(true);
    expect(grid.blocked(11, 6)).toBe(false);
    expect(building.insideFloor(21, 5)).toBe(false);
    expect(building.DESKS).toHaveLength(4);
    expect(building.SLOTS.coffee[0]).toEqual({ x: 16, y: 11, face: 'up' });
    expect(building.ROOM_SIGNS.map((s) => s.name)).toEqual(expect.arrayContaining(['Work', 'Lounge']));
  });

  it('moves slots, the boss seat and the whiteboard decor with their pieces', () => {
    building.applyPlan(tiny([...moveKind('coffee', 1, 3).map((p) => (p.kind === 'bossDesk' ? { ...p, x: 17, y: 6 } : p))]));
    expect(building.GRID.blocked(15, 10)).toBe(false);
    expect(building.SLOTS.coffee[0]).toEqual({ x: 2, y: 4, face: 'up' });
    expect(building.BOSS_SEAT).toEqual({ x: 18, y: 5 });
    building.applyPlan(tiny(moveKind('whiteboard', 2, 2)));
    expect(building.PLANNING?.board.from).toBe(1);
    expect(building.PLANNING?.light.from).toBe(building.PLANNING!.board.from + building.PLANNING!.board.len);
  });

  it('keeps only standing room people can walk to', () => {
    building.applyPlan(tiny());
    expect(building.STANDING).toEqual(TINY_SHELL.standing);
    building.applyPlan(tiny([...TINY_PIECES, { kind: 'plant', x: 19, y: 6 }, { kind: 'plant', x: 20, y: 5 }, { kind: 'plant', x: 20, y: 7 }]));
    expect(building.STANDING).toEqual([]);
  });

  it('goes back to the shipped office', () => {
    const before = { desks: building.DESKS.length, door: building.DOOR, seats: building.HIRE_SEATS.length };
    building.applyPlan(tiny());
    building.applyPlan(MAIN);
    expect({ desks: building.DESKS.length, door: building.DOOR, seats: building.HIRE_SEATS.length }).toEqual(before);
  });
});
