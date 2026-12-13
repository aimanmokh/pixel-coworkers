import { describe, expect, it } from 'vitest';
import { Crowd } from '../src/core/crowd';
import type { Tile } from '../src/core/path';
import { BossWalker, type BossFloor } from '../src/web/boss-walk';
import { BOSS_ID } from '../src/web/character-walk';

/**
 * A 10x10 room: walls round the edge, a wall down x 5 with a doorway at (5, 5), the boss chair at
 * (2, 1) (furniture), and a desk chair at (3, 3) (open floor, but nobody stands on it).
 */
function room(): { floor: BossFloor; crowd: Crowd } {
  const wall = (t: Tile): boolean => t.x <= 0 || t.y <= 0 || t.x >= 9 || t.y >= 9 || (t.x === 5 && t.y !== 5);
  const blocked = (t: Tile): boolean => wall(t) || (t.x === 2 && t.y === 1);
  const passable = (t: Tile): boolean => !blocked(t) && !(t.x === 3 && t.y === 3);
  const floor: BossFloor = {
    grid: { w: 10, h: 10, blocked: (x, y) => blocked({ x, y }) },
    passable,
    standable: (t) => passable(t) && !(t.x === 5 && t.y === 5),
    seat: () => ({ x: 2, y: 1 }),
  };
  return { floor, crowd: new Crowd() };
}

/** Run the walker for `ms` in 50 ms frames. */
function run(w: BossWalker, ms: number, from = 0): number {
  let t = from;
  for (; t < from + ms; t += 50) w.update(0.05, t);
  return t;
}

describe('the boss on foot', () => {
  it('starts seated at the desk, holding no tile', () => {
    const { floor, crowd } = room();
    const w = new BossWalker(floor, crowd);
    expect(w.seated).toBe(true);
    expect(w.holds({ x: 2, y: 1 })).toBe(false);
  });

  it('stands up beside the chair, on a tile of its own in the crowd', () => {
    const { floor, crowd } = room();
    const w = new BossWalker(floor, crowd);
    expect(w.standUp()).toBe(true);
    expect(w.seated).toBe(false);
    expect(Math.abs(w.tile.x - 2) + Math.abs(w.tile.y - 1)).toBe(1);
    expect(crowd.blockerAt(w.tile, 'someone')).toBe(BOSS_ID);
  });

  it('walks a click through the doorway to the other room, never onto the chair', () => {
    const { floor, crowd } = room();
    const w = new BossWalker(floor, crowd);
    expect(w.walkTo({ x: 7, y: 7 })).toBe(true);
    expect(w.goal).toEqual({ x: 7, y: 7 });
    const seen: Tile[] = [];
    for (let t = 0; t < 8000 && w.isBusy(); t += 50) {
      w.update(0.05, t);
      seen.push(w.tile);
    }
    expect(w.tile).toEqual({ x: 7, y: 7 });
    expect(w.goal).toBeNull();
    expect(seen.some((t) => t.x === 5 && t.y === 5)).toBe(true);
    expect(seen.some((t) => t.x === 3 && t.y === 3)).toBe(false);
  });

  it('a click on furniture or a wall walks to the nearest tile to stand on', () => {
    const { floor, crowd } = room();
    const w = new BossWalker(floor, crowd);
    expect(w.walkTo({ x: 5, y: 3 })).toBe(true);
    expect(floor.standable(w.goal!)).toBe(true);
  });

  it('waits for someone standing in the way rather than walking through them', () => {
    const { floor, crowd } = room();
    const w = new BossWalker(floor, crowd);
    w.standUp();
    const start = w.tile;
    const ahead = { x: start.x, y: start.y + 1 };
    crowd.place('ada', ahead);
    w.stepTo(ahead);
    run(w, 2000);
    expect(w.tile).toEqual(start);
    expect(w.isMoving()).toBe(false);
    crowd.release('ada');
    run(w, 1000, 2000);
    expect(w.tile).toEqual(ahead);
  });

  it('goes round someone in the way on a click walk', () => {
    const { floor, crowd } = room();
    const w = new BossWalker(floor, crowd);
    w.standUp();
    w.walkTo({ x: 1, y: 7 });
    crowd.place('ada', { x: 1, y: 4 });
    crowd.place('bo', { x: 2, y: 4 });
    const t = run(w, 8000);
    expect(t).toBeGreaterThan(0);
    expect(w.tile).toEqual({ x: 1, y: 7 });
  });

  it('steps off a doorway it was left on', () => {
    const { floor, crowd } = room();
    const w = new BossWalker(floor, crowd);
    w.walkTo({ x: 4, y: 5 });
    run(w, 6000);
    w.stepTo({ x: 5, y: 5 });
    run(w, 1000, 6000);
    expect(w.tile).toEqual({ x: 5, y: 5 });
    w.settle();
    run(w, 2000, 7000);
    expect(floor.standable(w.tile)).toBe(true);
  });

  it('walks back to the desk and sits, giving up its tile', () => {
    const { floor, crowd } = room();
    const w = new BossWalker(floor, crowd);
    w.walkTo({ x: 7, y: 7 });
    run(w, 8000);
    w.goSit();
    run(w, 8000, 8000);
    expect(w.seated).toBe(true);
    expect(crowd.isOccupied({ x: 7, y: 7 }, 'x')).toBe(false);
    expect(crowd.isOccupied({ x: 2, y: 2 }, 'x')).toBe(false);
  });

  it('perches on a seat it uses and stands back up when it moves on', () => {
    const { floor, crowd } = room();
    const w = new BossWalker(floor, crowd);
    w.standUp();
    const { x, y } = w;
    w.startUse('lounge', 'up', 0, { dx: 0, dy: -0.4 });
    expect(w.use?.station).toBe('lounge');
    expect(w.dir).toBe('up');
    expect(w.y).toBeLessThan(y);
    w.stepTo({ x: w.tile.x, y: w.tile.y + 1 });
    expect(w.use).toBeNull();
    expect(w.x).toBe(x);
  });
});
