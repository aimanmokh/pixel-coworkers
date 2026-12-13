import { describe, expect, it } from 'vitest';
import { BODY_R, clearLine, overlap, slide, stringPull, type Point } from '../src/web/boss-motion';

/** Solid tiles from a list of "x,y" keys. */
const solidOf = (...tiles: string[]) => {
  const set = new Set(tiles);
  return (x: number, y: number): boolean => set.has(`${x},${y}`);
};
const none = (): boolean => false;
const len = (p: Point): number => Math.hypot(p.x, p.y);

describe('the boss body against blocked tiles', () => {
  it('overlaps nothing in the open, and a tile it pokes into', () => {
    const solid = solidOf('3,2');
    expect(overlap({ x: 2.5, y: 2.5 }, BODY_R, solid)).toBeLessThanOrEqual(0);
    expect(overlap({ x: 2.8, y: 2.5 }, BODY_R, solid)).toBeGreaterThan(0);
  });

  it('overlaps the corner of a diagonal tile it reaches round', () => {
    const solid = solidOf('3,3');
    expect(overlap({ x: 2.9, y: 2.9 }, BODY_R, solid)).toBeGreaterThan(0);
    expect(overlap({ x: 2.7, y: 2.7 }, BODY_R, solid)).toBeLessThanOrEqual(0);
  });
});

describe('moving with slide', () => {
  it('moves freely in the open, by exactly the step asked', () => {
    const to = slide({ x: 5.5, y: 5.5 }, { x: -0.3, y: -0.3 }, BODY_R, none);
    expect(to.x).toBeCloseTo(5.2);
    expect(to.y).toBeCloseTo(5.2);
  });

  it('stops at a wall straight ahead, the body just touching it', () => {
    const wall = (x: number): boolean => x === 3;
    const to = slide({ x: 5.5, y: 5.5 }, { x: -3, y: 0 }, BODY_R, wall);
    expect(to.x).toBeCloseTo(4 + BODY_R, 1);
    expect(to.x).toBeGreaterThanOrEqual(4 + BODY_R - 1e-9);
    expect(to.y).toBeCloseTo(5.5);
  });

  it('slides along a wall it walks into at an angle', () => {
    const wall = (x: number): boolean => x === 3;
    const to = slide({ x: 4.4, y: 5.5 }, { x: -1, y: -1 }, BODY_R, wall);
    expect(to.x).toBeGreaterThanOrEqual(4 + BODY_R - 1e-9);
    expect(to.y).toBeLessThan(4.6);
  });

  it('never cuts through the corner of a blocked tile', () => {
    // Walk diagonally past the corner of tile (3,3): the body must never overlap it on the way.
    const solid = solidOf('3,3');
    let p: Point = { x: 2.5, y: 2.5 };
    for (let i = 0; i < 40; i += 1) {
      p = slide(p, { x: 0.05, y: 0.05 }, BODY_R, solid);
      expect(overlap(p, BODY_R, solid)).toBeLessThanOrEqual(1e-9);
    }
  });

  it('will not squeeze between two diagonal blocked tiles', () => {
    const solid = solidOf('3,2', '2,3');
    const to = slide({ x: 2.5, y: 2.5 }, { x: 1, y: 1 }, BODY_R, solid);
    expect(Math.floor(to.x) === 3 && Math.floor(to.y) === 3).toBe(false);
  });

  it('lets a body already overlapping someone back out, never further in', () => {
    const solid = solidOf('3,2');
    const start = { x: 2.85, y: 2.5 };
    expect(slide(start, { x: 0.1, y: 0 }, BODY_R, solid)).toEqual(start);
    expect(slide(start, { x: -0.1, y: 0 }, BODY_R, solid).x).toBeCloseTo(2.75);
  });

  it('passes through a one-tile doorway', () => {
    const wall = (x: number, y: number): boolean => x === 5 && y !== 5;
    let p: Point = { x: 3.5, y: 5.5 };
    for (let i = 0; i < 30; i += 1) p = slide(p, { x: 0.15, y: 0 }, BODY_R, wall);
    expect(p.x).toBeGreaterThan(7);
  });
});

describe('line of sight with a body radius', () => {
  it('is clear in the open and shut through a wall', () => {
    expect(clearLine({ x: 1.5, y: 1.5 }, { x: 8.5, y: 6.5 }, BODY_R, none)).toBe(true);
    expect(clearLine({ x: 1.5, y: 1.5 }, { x: 8.5, y: 1.5 }, BODY_R, solidOf('4,1'))).toBe(false);
  });

  it('is shut when the body would clip a corner the centre line misses', () => {
    // The centre line stays left of tile (3,3) but passes within 0.17 tiles of it: too close for the body.
    expect(clearLine({ x: 2.5, y: 1.5 }, { x: 2.9, y: 4.5 }, BODY_R, solidOf('3,3'))).toBe(false);
    expect(clearLine({ x: 2.5, y: 1.5 }, { x: 2.5, y: 4.5 }, BODY_R, solidOf('3,3'))).toBe(true);
  });
});

describe('string-pulling a grid path', () => {
  const centres = (tiles: readonly [number, number][]): Point[] => tiles.map(([x, y]) => ({ x: x + 0.5, y: y + 0.5 }));

  it('goes straight to the end when nothing is in the way', () => {
    const path = centres([[1, 1], [2, 1], [3, 1], [3, 2], [3, 3], [4, 3], [5, 3]]);
    expect(stringPull(path, BODY_R, none)).toEqual([path[0], path[6]]);
  });

  it('cuts a clean diagonal round an obstacle, keeping the body clear of it', () => {
    // A block at (3..4, 2..4) between (1,3) and (6,3): the path goes round its top.
    const block = (x: number, y: number): boolean => x >= 3 && x <= 4 && y >= 2 && y <= 4;
    const path = centres([[1, 3], [2, 3], [2, 2], [2, 1], [3, 1], [4, 1], [5, 1], [5, 2], [5, 3], [6, 3]]);
    const pulled = stringPull(path, BODY_R, block);
    expect(pulled.length).toBeLessThan(path.length);
    expect(pulled[0]).toEqual(path[0]);
    expect(pulled.at(-1)).toEqual(path.at(-1));
    for (let i = 1; i < pulled.length; i += 1) expect(clearLine(pulled[i - 1]!, pulled[i]!, BODY_R, block)).toBe(true);
    const walked = pulled.slice(1).reduce((n, p, i) => n + len({ x: p.x - pulled[i]!.x, y: p.y - pulled[i]!.y }), 0);
    expect(walked).toBeLessThan(path.length - 1);
  });

  it('keeps a path of one point or none as it is', () => {
    expect(stringPull([], BODY_R, none)).toEqual([]);
    expect(stringPull([{ x: 1, y: 1 }], BODY_R, none)).toEqual([{ x: 1, y: 1 }]);
  });
});
