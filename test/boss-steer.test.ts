import { describe, expect, it } from 'vitest';
import { facingFor, heldScreen, heldVector, isSteerKey, screenToGrid } from '../src/web/boss-steer';
import { HALF_H, HALF_W } from '../src/web/iso-proj';

const held = (...keys: string[]): ReadonlySet<string> => new Set(keys);
/** A grid vector as it shows on screen (isoPoint without the origin). */
const onScreen = (g: { x: number; y: number }): { x: number; y: number } => ({ x: (g.x - g.y) * HALF_W, y: (g.x + g.y) * HALF_H });
const S = Math.SQRT1_2;

describe('boss steering keys', () => {
  it('knows WASD (either case) and the arrows, nothing else', () => {
    for (const k of ['w', 'A', 's', 'D', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) expect(isSteerKey(k)).toBe(true);
    for (const k of ['e', 'b', ' ', 'Enter', 'q']) expect(isSteerKey(k)).toBe(false);
  });

  it('points each key straight along the screen', () => {
    expect(heldScreen(held('w'))).toEqual({ x: 0, y: -1 });
    expect(heldScreen(held('ArrowDown'))).toEqual({ x: 0, y: 1 });
    expect(heldScreen(held('a'))).toEqual({ x: -1, y: 0 });
    expect(heldScreen(held('D'))).toEqual({ x: 1, y: 0 });
  });

  it('normalises two keys to a screen diagonal no longer than one key', () => {
    const v = heldScreen(held('w', 'd'))!;
    expect(v.x).toBeCloseTo(S);
    expect(v.y).toBeCloseTo(-S);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1);
  });

  it('cancels opposite keys and ignores other keys held', () => {
    expect(heldScreen(held('w', 's'))).toBeNull();
    expect(heldScreen(held('e'))).toBeNull();
    expect(heldScreen(held('w', 's', 'd'))).toEqual({ x: 1, y: 0 });
  });
});

describe('screen direction to the floor grid', () => {
  it('turns screen up into the grid diagonal that shows straight up', () => {
    const g = screenToGrid({ x: 0, y: -1 });
    expect(g.x).toBeCloseTo(-S);
    expect(g.y).toBeCloseTo(-S);
    expect(onScreen(g).x).toBeCloseTo(0);
  });

  it('keeps every direction one tile per tile walked, so diagonals are not faster', () => {
    for (const keys of [['w'], ['d'], ['w', 'd'], ['s', 'a'], ['s', 'd']]) {
      const g = heldVector(held(...keys))!;
      expect(Math.hypot(g.x, g.y)).toBeCloseTo(1);
    }
  });

  it('runs W+D up-right at 45 degrees on screen, S+A down-left', () => {
    const ur = onScreen(heldVector(held('w', 'd'))!);
    expect(ur.x).toBeGreaterThan(0);
    expect(ur.y).toBeCloseTo(-ur.x);
    const dl = onScreen(heldVector(held('s', 'a'))!);
    expect(dl.x).toBeLessThan(0);
    expect(dl.y).toBeCloseTo(-dl.x);
  });

  it('is null with nothing held', () => {
    expect(heldVector(held())).toBeNull();
  });
});

describe('facing from a movement angle', () => {
  // Facings run along the grid axes: right +x, down +y, left -x, up -y.
  it('picks the closest facing of the four', () => {
    expect(facingFor({ x: 1, y: 0.2 }, 'up')).toBe('right');
    expect(facingFor({ x: -0.1, y: 1 }, 'up')).toBe('down');
    expect(facingFor({ x: -1, y: -0.3 }, 'down')).toBe('left');
    expect(facingFor({ x: 0.3, y: -1 }, 'down')).toBe('up');
  });

  it('picks the closest facing for a screen diagonal', () => {
    expect(facingFor(heldVector(held('w', 'd'))!, 'down')).toBe('up');
    expect(facingFor(heldVector(held('s', 'd'))!, 'up')).toBe('right');
  });

  it('breaks a dead heat (straight up the screen) on the side of the screen it already faced', () => {
    const up = heldVector(held('w'))!;
    expect(facingFor(up, 'down')).toBe('left');
    expect(facingFor(up, 'right')).toBe('up');
    expect(facingFor(up, 'left')).toBe('left');
    expect(facingFor(up, 'up')).toBe('up');
  });

  it('holds its facing through small wobbles near the boundary, so it never flickers', () => {
    expect(facingFor({ x: -1, y: -1.15 }, 'left')).toBe('left');
    expect(facingFor({ x: -1.15, y: -1 }, 'up')).toBe('up');
    expect(facingFor({ x: -0.2, y: -1 }, 'left')).toBe('up');
  });

  it('keeps the facing it had when it barely moves', () => {
    expect(facingFor({ x: 0, y: 0 }, 'left')).toBe('left');
  });
});
