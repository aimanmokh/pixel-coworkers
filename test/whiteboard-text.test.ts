import { describe, expect, it } from 'vitest';
import { boardBox, boardMask, faceCoords, insideBoard, placeBoardWriting, takeBoardWriting, type BoardPlacement } from '../src/web/whiteboard-text';

const left: BoardPlacement = { origin: [10, 40], width: 20, height: 8, slope: -1, rows: [], count: '1/2', t: 0 };

/** A scene patch over the board's box: board white, with a dark "person" over columns 4..6. */
function scene(p: BoardPlacement): { data: Uint8ClampedArray; box: ReturnType<typeof boardBox> } {
  const box = boardBox(p);
  const data = new Uint8ClampedArray(box.w * box.h * 4);
  for (let y = 0; y < box.h; y++) {
    for (let x = 0; x < box.w; x++) {
      const i = (y * box.w + x) * 4;
      const person = x >= 4 && x <= 6;
      data.set(person ? [60, 40, 30, 255] : [200, 196, 188, 255], i);
    }
  }
  return { data, box };
}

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

  it('writes only over pixels that still show the board, never over someone standing in front', () => {
    const { data, box } = scene(left);
    const mask = boardMask(data, box, left);
    const at = (x: number, y: number): number => mask[(y - box.y) * box.w + (x - box.x)]!;
    expect(at(12, 40)).toBe(255);
    expect(at(15, 37)).toBe(0);
    expect(at(10, 30)).toBe(0);
  });

  it('writes a board only in the frame that drew it', () => {
    placeBoardWriting(left);
    expect(takeBoardWriting()).toBe(left);
    expect(takeBoardWriting()).toBeNull();
  });
});
