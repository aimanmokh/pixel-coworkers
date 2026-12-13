import { describe, expect, it } from 'vitest';
import { couldCover } from '../src/web/board-occluder';
import { isoPoint } from '../src/web/iso-proj';
import { screenRect, type Rect } from '../src/web/screen-rect';

/** The patch of scene round tile (x, y)'s corner, as a board would occupy. */
function patchAt(x: number, y: number): Rect {
  const [px, py] = isoPoint(x, y);
  return [px - 20, py - 40, px + 20, py];
}

describe('what could cover the whiteboard', () => {
  const patch = patchAt(10, 2);

  it('counts a person standing in front of it', () => {
    expect(couldCover({ box: [9.5, 2.5, 10.5, 3.5] }, patch)).toBe(true);
  });

  it('skips pieces nowhere near its patch of the scene', () => {
    expect(couldCover({ box: [30, 25, 31, 26] }, patch)).toBe(false);
    expect(couldCover({ box: [1, 20, 2, 21] }, patch)).toBe(false);
  });

  it('keeps anything with no footprint, since it could be anywhere', () => {
    expect(couldCover({}, patch)).toBe(true);
  });

  it('reaches up from a footprint: a tall piece below the board can still cover it', () => {
    const below = screenRect([10, 3, 11, 4]);
    expect(below[1]).toBeLessThan(isoPoint(10, 3)[1]);
    expect(couldCover({ box: [10, 3, 11, 4] }, patch)).toBe(true);
  });
});
