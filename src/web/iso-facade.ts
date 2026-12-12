import type { Tile } from '../core/path';
import type { WallCell } from './iso-walls';

/**
 * The cut-away outer walls facing the camera (the footprint's front, +y, and right, +x, edges):
 * the same sill height as the interior walls, so one cut rule runs round the whole building. The
 * walls follow a 4-tile bay grid: the middle two tiles of each bay are windows (a low sill with
 * glass above), the rest are solid piers; the shop front is glazed full height with the door open.
 */

export interface FacadeOptions {
  inside(x: number, y: number): boolean;
  /** Open-air rooms get railings instead (drawn elsewhere). */
  outdoor(x: number, y: number): boolean;
  /** Edge tiles glazed from floor to cut (the lobby's shop front). */
  storefront(x: number, y: number): boolean;
  /** The street door's tiles: left open in the wall. */
  readonly doors: readonly Tile[];
  paint(x: number, y: number): string;
}

/** Bays are 4 tiles from the building's first tile: the middle two are windows. */
export const isBayWindow = (n: number): boolean => n % 4 === 2 || n % 4 === 3;

function edgeCell(o: FacadeOptions, x: number, y: number, axis: 'x' | 'y'): WallCell {
  const along = axis === 'x' ? x : y - 1;
  if (o.storefront(x, y)) return { x, y, axis, kind: 'glass', paint: o.paint(x, y) };
  return { x, y, axis, kind: 'wall', paint: o.paint(x, y), glazed: isBayWindow(along) };
}

/** Facade cells along the front and right edges of the footprint. */
export function facadeCells(o: FacadeOptions, cols = 64, rows = 64): WallCell[] {
  const cells: WallCell[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!o.inside(x, y) || o.outdoor(x, y)) continue;
      const isDoor = o.doors.some((d) => d.x === x && d.y === y);
      if (!o.inside(x, y + 1) && !isDoor) cells.push(edgeCell(o, x, y, 'x'));
      if (!o.inside(x + 1, y)) cells.push(edgeCell(o, x, y, 'y'));
    }
  }
  return cells;
}
