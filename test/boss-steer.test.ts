import { describe, expect, it } from 'vitest';
import { heldDirection, isSteerKey, nextStep } from '../src/web/boss-steer';

const held = (...keys: string[]): ReadonlySet<string> => new Set(keys);

describe('boss steering keys', () => {
  it('knows WASD (either case) and the arrows, nothing else', () => {
    for (const k of ['w', 'A', 's', 'D', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) expect(isSteerKey(k)).toBe(true);
    for (const k of ['e', 'b', ' ', 'Enter', 'q']) expect(isSteerKey(k)).toBe(false);
  });

  it('turns one screen direction into the two grid axes it lies between', () => {
    // isoPoint: +x runs down-right on screen, +y down-left.
    expect(heldDirection(held('w'))).toEqual({ dx: -1, dy: -1 });
    expect(heldDirection(held('ArrowDown'))).toEqual({ dx: 1, dy: 1 });
    expect(heldDirection(held('d'))).toEqual({ dx: 1, dy: -1 });
    expect(heldDirection(held('a'))).toEqual({ dx: -1, dy: 1 });
  });

  it('runs a diagonal combo straight along one iso axis', () => {
    expect(heldDirection(held('w', 'd'))).toEqual({ dx: 0, dy: -1 });
    expect(heldDirection(held('ArrowUp', 'ArrowLeft'))).toEqual({ dx: -1, dy: 0 });
    expect(heldDirection(held('s', 'd'))).toEqual({ dx: 1, dy: 0 });
    expect(heldDirection(held('S', 'A'))).toEqual({ dx: 0, dy: 1 });
  });

  it('cancels opposite keys and ignores other keys held', () => {
    expect(heldDirection(held('w', 's'))).toBeNull();
    expect(heldDirection(held('e'))).toBeNull();
    expect(heldDirection(held('w', 's', 'd'))).toEqual({ dx: 1, dy: -1 });
  });
});

describe('the next tile', () => {
  const open = (): boolean => true;
  const from = { x: 5, y: 5 };

  it('steps along a single axis, or nowhere when that tile is shut', () => {
    expect(nextStep(from, { dx: 0, dy: -1 }, 0, open)).toEqual({ x: 5, y: 4 });
    expect(nextStep(from, { dx: 0, dy: -1 }, 0, () => false)).toBeNull();
  });

  it('alternates the axes of a diagonal, so the walk reads straight on screen', () => {
    expect(nextStep(from, { dx: -1, dy: -1 }, 0, open)).toEqual({ x: 4, y: 5 });
    expect(nextStep(from, { dx: -1, dy: -1 }, 1, open)).toEqual({ x: 5, y: 4 });
  });

  it('slides along a wall when one axis of a diagonal is shut', () => {
    const noX = (t: { x: number; y: number }): boolean => t.x === from.x;
    expect(nextStep(from, { dx: -1, dy: -1 }, 0, noX)).toEqual({ x: 5, y: 4 });
  });
});
