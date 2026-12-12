import { describe, expect, it } from 'vitest';
import { ISO_PROJECTION, pickTile, type LayoutProjection } from '../src/web/layout-projection';

/** A flat top-down grid, 16 px a tile: what a top-down view would plug in. */
const TOP_DOWN: LayoutProjection = {
  tileAt: (px, py) => [px / 16, py / 16],
  tilePolygon: (x, y, w, h) => [[x * 16, y * 16], [(x + w) * 16, y * 16], [(x + w) * 16, (y + h) * 16], [x * 16, (y + h) * 16]],
  pickReach: 24,
  pickStep: 4,
};

describe('layout projections', () => {
  for (const [name, proj] of [['iso', ISO_PROJECTION], ['top-down', TOP_DOWN]] as const) {
    it(`${name}: the centre of a tile's polygon maps back into that tile`, () => {
      for (const [x, y] of [[3, 4], [20, 15], [40, 31]] as const) {
        const pts = proj.tilePolygon(x, y, 1, 1);
        const cx = pts.reduce((n, p) => n + p[0], 0) / pts.length;
        const cy = pts.reduce((n, p) => n + p[1], 0) / pts.length;
        expect(proj.tileAt(cx, cy).map(Math.floor)).toEqual([x, y]);
      }
    });
  }

  it('picks the tile under the pointer, or a piece a little below it on screen (a tall sprite)', () => {
    const hasPiece = (x: number, y: number): boolean => x === 2 && y === 3;
    expect(pickTile(TOP_DOWN, 2 * 16 + 8, 3 * 16 + 8, hasPiece)).toEqual({ tile: { x: 2, y: 3 }, piece: { x: 2, y: 3 } });
    expect(pickTile(TOP_DOWN, 2 * 16 + 8, 2 * 16 + 8, hasPiece)).toEqual({ tile: { x: 2, y: 2 }, piece: { x: 2, y: 3 } });
    expect(pickTile(TOP_DOWN, 2 * 16 + 8, 1 * 16 + 4, hasPiece).piece).toBeNull();
  });
});
