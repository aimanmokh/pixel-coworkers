import { describe, expect, it } from 'vitest';
import { checkLayout } from '../src/core/layout-check';
import { buildingOf, type LayoutFile } from '../src/core/layout-file';
import { expandPiece, type PlacedPiece } from '../src/core/pieces';
import { planningStretch, planningWall, spanTiles } from '../src/core/planning-wall';
import { TINY_PIECES, TINY_SHELL } from './helpers/tiny-office';

const at = (x: number, y: number, w: number, h: number): { x: number; y: number; w: number; h: number } => ({ x, y, w, h });

describe('the planning wall over the whiteboard spot', () => {
  it('hangs on the back wall over a spot in a row: board, then build light, then file wall, left to right', () => {
    const wall = planningWall(at(5, 2, 5, 1));
    expect(wall).toEqual({ side: 'back', board: { from: 4, len: 7 }, light: { from: 11, len: 2 }, files: { from: 13, len: 3 } });
    expect(planningStretch(wall!)).toEqual({ from: 4, len: 12 });
  });

  it('hangs on the tall left wall over a spot in a column, reading the same way on screen (front to back)', () => {
    const wall = planningWall(at(1, 26, 1, 5));
    expect(wall?.side).toBe('left');
    // The board spans the spot and a tile either side; the light and the file wall run on toward the back.
    expect(wall?.board).toEqual({ from: 25, len: 7 });
    expect(wall?.light).toEqual({ from: 23, len: 2 });
    expect(wall?.files).toEqual({ from: 20, len: 3 });
    expect(planningStretch(wall!)).toEqual({ from: 20, len: 12 });
    expect(spanTiles(wall!.light)).toEqual([23, 24]);
  });

  it('has no planning wall without a spot', () => {
    expect(planningWall(null)).toBeNull();
  });
});

describe('the whiteboard spot as a column', () => {
  it('is a walk-through spot facing the left wall, favourite in the middle', () => {
    const part = expandPiece({ kind: 'whiteboard', x: 1, y: 4, w: 1, h: 5 });
    expect(part.slots.board?.map((s) => [s.x, s.y, s.face])).toEqual([[1, 6, 'left'], [1, 5, 'left'], [1, 7, 'left'], [1, 4, 'left'], [1, 8, 'left']]);
  });

  const layout = (pieces: readonly PlacedPiece[]): LayoutFile => ({ version: 2, building: buildingOf(TINY_SHELL), furniture: pieces, floors: {} });
  const withBoard = (board: PlacedPiece): LayoutFile => layout([...TINY_PIECES.filter((p) => p.kind !== 'whiteboard'), board]);
  const messages = (l: LayoutFile): string => checkLayout(TINY_SHELL, l).map((i) => i.message).join('\n');

  it('must stand against the left wall itself', () => {
    expect(messages(withBoard({ kind: 'whiteboard', x: 2, y: 7, w: 1, h: 5 }))).toMatch(/left wall/);
  });

  it('needs room along the wall for the build light and file wall', () => {
    expect(messages(withBoard({ kind: 'whiteboard', x: 1, y: 3, w: 1, h: 5 }))).toMatch(/build light and file wall/);
  });
});
