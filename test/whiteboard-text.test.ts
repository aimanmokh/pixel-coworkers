import { describe, expect, it } from 'vitest';
import { boardBox, faceCoords, insideBoard, peekBoardWriting, placeBoardWriting, takeBoardWriting, type BoardPlacement } from '../src/web/whiteboard-text';

const left: BoardPlacement = { origin: [10, 40], width: 20, height: 8, slope: -1, rows: [], count: '1/2', t: 0 };

describe('the whiteboard writing at screen resolution (client: normal font, readable at fit zoom)', () => {
  it('follows the left wall up to the right: half a pixel up per pixel across', () => {
    expect(faceCoords(left, 10, 40)).toEqual([0.5, 0.75]);
    expect(insideBoard(left, 29, 31)).toBe(true);
    expect(insideBoard(left, 29, 45)).toBe(false);
  });

  it('boxes the whole sheared writing area', () => {
    expect(boardBox(left)).toEqual({ x: 10, y: 30, w: 21, h: 19 });
    expect(boardBox({ ...left, slope: 1 })).toEqual({ x: 10, y: 40, w: 21, h: 19 });
  });

  it('writes a board only in the frame that drew it', () => {
    placeBoardWriting(left);
    expect(takeBoardWriting()).toBe(left);
    expect(takeBoardWriting()).toBeNull();
  });
});
