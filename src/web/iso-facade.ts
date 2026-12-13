import type { Tile } from '../core/path';
import { runsOf, THICK, type Run, type WallCell } from './iso-walls';

export { windowFrames } from './iso-walls';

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
  /** Where an interior wall runs into the side facade (its x-axis wall tiles): the facade stays solid there. */
  junction?(x: number, y: number): boolean;
  /**
   * Where an interior wall runs into the front facade (its y-axis wall tiles). When given, the front
   * is glazed like the side, one window centred in each room's stretch; without it, on the bay grid.
   */
  frontJunction?(x: number, y: number): boolean;
}

/** Bays are 4 tiles from the building's first tile: the middle two are windows. */
export const isBayWindow = (n: number): boolean => n % 4 === 2 || n % 4 === 3;

function edgeCell(o: FacadeOptions, x: number, y: number, axis: 'x' | 'y'): WallCell {
  if (o.storefront(x, y)) return { x, y, axis, kind: 'glass', paint: o.paint(x, y) };
  return { x, y, axis, kind: 'wall', paint: o.paint(x, y), glazed: axis === 'x' ? frontGlazed(o, x, y) : sideGlazed(o, x, y) };
}

function frontGlazed(o: FacadeOptions, x: number, y: number): boolean {
  if (!o.frontJunction) return isBayWindow(x);
  const junction = (xx: number): boolean => o.frontJunction?.(xx, y) ?? false;
  const edge = (xx: number): boolean => !o.inside(xx, y) || o.outdoor(xx, y) || o.storefront(xx, y) || o.doors.some((d) => d.x === xx && d.y === y);
  const pane = (xx: number): boolean => !edge(xx) && !edge(xx - 1) && !edge(xx + 1) && !junction(xx) && !junction(xx - 1) && !junction(xx + 1);
  return pane(x) && (pane(x - 1) || pane(x + 1));
}

/**
 * The side facade's rooms are short, so each gets one window centred between its walls: a pier at
 * each corner and either side of every junction with an interior wall, glass on the rest, and never
 * a lone pane (a window is at least two tiles).
 */
function sideGlazed(o: FacadeOptions, x: number, y: number): boolean {
  const junction = (yy: number): boolean => o.junction?.(x, yy) ?? false;
  const edge = (yy: number): boolean => !o.inside(x, yy) || o.outdoor(x, yy);
  const pane = (yy: number): boolean => !edge(yy) && !edge(yy - 1) && !edge(yy + 1) && !junction(yy) && !junction(yy - 1) && !junction(yy + 1);
  return pane(y) && (pane(y - 1) || pane(y + 1));
}

/** Edge tiles that let light out at night: window bays, glazed shop front and the open street door. */
export function spillCells(cells: readonly WallCell[], doors: readonly Tile[]): { x: number; y: number; axis: 'x' | 'y' }[] {
  const glass = cells.filter((c) => c.kind !== 'wall' || c.glazed).map(({ x, y, axis }) => ({ x, y, axis }));
  const out = [...glass, ...doors.map(({ x, y }) => ({ x, y, axis: 'x' as const }))];
  return out.sort((a, b) => a.axis.localeCompare(b.axis) || a.x - b.x || a.y - b.y);
}

/** Facade cells along the front and right edges of the footprint. */
export function facadeCells(o: FacadeOptions, cols = 64, rows = 64): WallCell[] {
  const cells: WallCell[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!o.inside(x, y) || o.outdoor(x, y)) continue;
      const isDoor = o.doors.some((d) => d.x === x && d.y === y);
      if (!o.inside(x, y + 1) && !isDoor) cells.push(edgeCell(o, x, y, 'x'));
      // A door in the side facade (the garden door, SITE-09) leaves it open; a front-row door is the street door.
      if (!o.inside(x + 1, y) && !(isDoor && o.inside(x, y + 1))) cells.push(edgeCell(o, x, y, 'y'));
    }
  }
  return cells;
}

/** Thickness of the tall back walls (their boxes run 0.1 tile behind the footprint's back edges). */
export const BACK_WALL_T = 0.1;

const tileKey = (x: number, y: number): string => `${x},${y}`;

/**
 * The facade as wall runs. They stand just outside the footprint (offset 1, on the slab's edge), so
 * a piece on an edge tile never runs into them, and each run reaches over the wall it meets at an
 * outer corner (the side facade, or a tall back wall), so corners close without a notch.
 */
export function facadeRunsOf(cells: readonly WallCell[], doors: readonly Tile[], inside: (x: number, y: number) => boolean): Run[] {
  const doorKeys = new Set(doors.map((d) => tileKey(d.x, d.y)));
  const all = new Set([...cells.map((c) => tileKey(c.x, c.y)), ...doorKeys]);
  const byAxis = (axis: 'x' | 'y'): Run[] => runsOf(cells.filter((c) => c.axis === axis), 1, all, doorKeys);
  return [...byAxis('x'), ...byAxis('y')].map((r) => closeCorners(r, inside));
}

function closeCorners(run: Run, inside: (x: number, y: number) => boolean): Run {
  const [x0, y0, x1, y1] = run.box;
  const first = run.from;
  const last = run.from + run.paints.length - 1;
  if (run.axis === 'x') {
    const y = Math.round(y0) - 1;
    const start = run.open[0] && !inside(first - 1, y) ? first - BACK_WALL_T : x0;
    const end = run.open[1] && !inside(last + 1, y) ? last + 1 + THICK : x1;
    return start === x0 && end === x1 ? run : { ...run, box: [start, y0, end, y1] };
  }
  const x = Math.round(x0) - 1;
  const start = run.open[0] && !inside(x, first - 1) ? first - BACK_WALL_T : y0;
  return start === y0 ? run : { ...run, box: [x0, start, x1, y1] };
}

/** An interior wall that runs into the facade stops flush against it: no outlined end inside the facade. */
export function closeAtFacade(run: Run, inside: (x: number, y: number) => boolean): Run {
  const last = run.from + run.paints.length - 1;
  const fixed = Math.floor(run.axis === 'x' ? run.box[1] : run.box[0]);
  const beyond = run.axis === 'x' ? !inside(last + 1, fixed) : !inside(fixed, last + 1);
  return beyond && run.open[1] ? { ...run, open: [run.open[0], false] } : run;
}
