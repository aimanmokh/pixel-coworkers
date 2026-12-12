import type { Tile } from '../core/path';
import { isoPoint, tileAt } from './iso-proj';

/**
 * How the layout editor meets the screen: the only view-specific part of it. Everything else
 * (the layout file, plan derivation, checks, undo, save, export and import) works in tiles.
 * A view supplies a projection between its canvas pixels and floor tiles; the iso view's is below.
 * A top-down view needs the same four things (see test/layout-projection.test.ts for one).
 */

export interface LayoutProjection {
  /** Canvas pixel to the floor tile under it, fractional. */
  tileAt(px: number, py: number): [number, number];
  /** The outline on the canvas of a w x h block of floor tiles at (x, y). */
  tilePolygon(x: number, y: number, w: number, h: number): [number, number][];
  /** How far below the pointer (canvas px) a footprint may be and still be picked: tall sprites stand above their tiles. */
  readonly pickReach: number;
  readonly pickStep: number;
}

export const ISO_PROJECTION: LayoutProjection = {
  tileAt,
  tilePolygon: (x, y, w, h) => [isoPoint(x, y), isoPoint(x + w, y), isoPoint(x + w, y + h), isoPoint(x, y + h)],
  pickReach: 44,
  pickStep: 4,
};

/** The tile under a canvas point and, if any, the nearest tile at or below it (on screen) holding a piece. */
export function pickTile(proj: LayoutProjection, px: number, py: number, hasPiece: (x: number, y: number) => boolean): { tile: Tile; piece: Tile | null } {
  const at = (h: number): Tile => {
    const [fx, fy] = proj.tileAt(px, py + h);
    return { x: Math.floor(fx), y: Math.floor(fy) };
  };
  const tile = at(0);
  for (let h = 0; h <= proj.pickReach; h += proj.pickStep) {
    const t = at(h);
    if (hasPiece(t.x, t.y)) return { tile, piece: t };
  }
  return { tile, piece: null };
}
