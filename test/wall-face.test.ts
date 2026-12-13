import { describe, expect, it } from 'vitest';
import { isoPoint } from '../src/web/iso-proj';
import { BACK_FACE, clockFrame, LEFT_FACE, screenEnds } from '../src/web/wall-face';
import { onWallSlope } from '../src/web/whiteboard';

describe('wall faces', () => {
  it('put the back wall along x at the back row and the left wall along y at x = 1, on whole pixels', () => {
    const [bx, by] = isoPoint(5, 2);
    expect(BACK_FACE.at(5, 10)).toEqual([Math.round(bx), Math.round(by - 10)]);
    const [lx, ly] = isoPoint(1, 20);
    expect(LEFT_FACE.at(20, 10)).toEqual([Math.round(lx), Math.round(ly - 10)]);
  });

  it('fall to the right on the back wall and rise to the right on the left wall, at 2:1', () => {
    const [ax, ay] = BACK_FACE.at(5, 0);
    const [bx, by] = BACK_FACE.at(6, 0);
    expect([bx - ax, by - ay]).toEqual([16, 8]);
    const [cx, cy] = LEFT_FACE.at(20, 0);
    const [dx, dy] = LEFT_FACE.at(19, 0);
    expect([dx - cx, dy - cy]).toEqual([16, -8]);
  });

  it('read a span left to right on screen: increasing x on the back wall, decreasing y on the left wall', () => {
    expect(screenEnds(BACK_FACE, 4, 9)).toEqual([4, 9]);
    expect(screenEnds(LEFT_FACE, 4, 9)).toEqual([9, 4]);
  });

  it('step wall pixels down the back wall and up the left wall', () => {
    expect(onWallSlope(6, 1)).toEqual([6, 4]);
    expect(onWallSlope(6, 1, -1)).toEqual([6, -2]);
  });

  it('show the same hour on both walls, as the left wall clock is re-stepped, not mirrored (ENG-06)', () => {
    expect(clockFrame(BACK_FACE, 15.5)).toBe(3);
    expect(clockFrame(LEFT_FACE, 15.5)).toBe(3);
    expect(clockFrame(LEFT_FACE, 12)).toBe(0);
  });
});
