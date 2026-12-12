import { describe, expect, it } from 'vitest';
import { keyPixels, regionSpace } from '../src/web/room-life-draw';

describe('sprite regions for overlays', () => {
  it('finds the pixels of a colour key in a frame', () => {
    expect(keyPixels(['..Q.', '.QQ.'], 'Q')).toEqual([[2, 0], [1, 1], [2, 1]]);
  });

  it('measures a sheared region from its left column and from the top of each column', () => {
    const space = regionSpace([[3, 0], [3, 1], [4, 1], [4, 2]]);
    expect(space.map((p) => [p.u, p.v])).toEqual([[0, 0], [0, 1], [1, 0], [1, 1]]);
  });
});
