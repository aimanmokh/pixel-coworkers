import { FLOOR_COUNT } from '../core/building';
import { COLS, ROWS, TILE } from '../core/office';

/**
 * 2:1 isometric projection for Bullpen Tower. Grid +x runs screen down-right,
 * +y runs down-left. The office floor (F1) sits one storey above the street;
 * `isoPoint` gives points on F1, `groundPoint` points on the street level.
 */

export const HALF_W = 16;
export const HALF_H = 8;
export const WALL_H = 40;
/** Height of one storey on screen: wall plus ceiling void plus slab. */
export const STOREY = 64;
/** Rows of street in front of the building (y = ROWS .. ROWS + STREET_ROWS - 1). */
export const STREET_ROWS = 5;
/** Ground reaches this many tiles left of the building so the street does not stop dead. */
export const GROUND_LEFT = 4;
export const GROUND_ROWS = ROWS + STREET_ROWS;
const SKY_H = 64;

const ORIGIN_X = (GROUND_ROWS + GROUND_LEFT) * HALF_W;
const ORIGIN_Y = SKY_H + WALL_H + STOREY * (FLOOR_COUNT - 1);

export const ISO_W = (COLS + GROUND_LEFT + GROUND_ROWS) * HALF_W;
export const ISO_H = ORIGIN_Y + (COLS + GROUND_ROWS) * HALF_H + 8;

/** The storey being drawn: isoPoint places floor-local tiles on it. */
let drawLevel = 1;
export function setDrawLevel(level: number): void {
  drawLevel = level;
}

/** Screen position (in the iso canvas) of floor-local point (tx, ty) on storey `level`. */
export function isoPoint(tx: number, ty: number, level = drawLevel): [number, number] {
  return [ORIGIN_X + (tx - ty) * HALF_W, ORIGIN_Y - STOREY * level + (tx + ty) * HALF_H];
}

/** Screen position of grid point (tx, ty) at street level. */
export function groundPoint(tx: number, ty: number): [number, number] {
  return isoPoint(tx, ty, 0);
}

/** Building world pixels (as characters store them; the storey is in y) to the iso canvas. */
export function projectWorld(x: number, y: number): [number, number] {
  const gy = (y - 6) / TILE;
  const level = Math.max(0, Math.min(FLOOR_COUNT - 1, Math.floor(gy / ROWS)));
  return isoPoint(x / TILE, gy - level * ROWS, level);
}

/** Something to draw on the floor: `box` is its footprint [x0, y0, x1, y1) in tiles, `depth` the fallback order. */
export interface Item {
  readonly depth: number;
  readonly box?: readonly [number, number, number, number];
  draw(ctx: CanvasRenderingContext2D): void;
}

/** -1 if a is surely behind b, 1 if in front, 0 if their footprints overlap on both axes. */
function footprintOrder(a: Item, b: Item): number {
  if (!a.box || !b.box) return 0;
  const [ax0, ay0, ax1, ay1] = a.box;
  const [bx0, by0, bx1, by1] = b.box;
  if (ax1 <= bx0 + 1e-6 || ay1 <= by0 + 1e-6) return -1;
  if (bx1 <= ax0 + 1e-6 || by1 <= ay0 + 1e-6) return 1;
  return 0;
}

/**
 * Painter's order for iso: an item whose footprint lies wholly behind another's
 * (lower x or lower y edge) is drawn first, so a person in front of a wide
 * shelf or table is never drawn under it. Items without a box fall back to depth.
 */
export function sortItems(items: readonly Item[]): Item[] {
  const byDepth = [...items].sort((a, b) => a.depth - b.depth);
  const out: Item[] = [];
  for (const item of byDepth) {
    let at = out.length;
    while (at > 0) {
      const prev = out[at - 1]!;
      const order = footprintOrder(item, prev);
      if (order < 0 || (order === 0 && item.depth < prev.depth)) at--;
      else break;
    }
    out.splice(at, 0, item);
  }
  return out;
}

export interface Block {
  readonly top: string;
  readonly left: string;
  readonly right: string;
  readonly height: number;
}

export function poly(ctx: CanvasRenderingContext2D, pts: ReadonlyArray<readonly [number, number]>, fill: string, stroke = true): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (!stroke) return;
  ctx.strokeStyle = 'rgba(27,22,34,0.9)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** A shaded box over a w x h footprint at (x, y) on the office floor, `height` px tall. */
export function drawBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, b: Block): void {
  const lift = (p: [number, number]): [number, number] => [p[0], p[1] - b.height];
  const a = isoPoint(x, y);
  const bx = isoPoint(x + w, y);
  const c = isoPoint(x + w, y + h);
  const d = isoPoint(x, y + h);
  poly(ctx, [d, c, lift(c), lift(d)], b.left);
  poly(ctx, [bx, c, lift(c), lift(bx)], b.right);
  poly(ctx, [lift(a), lift(bx), lift(c), lift(d)], b.top);
}

/** A flat tile diamond whose top corner is at (x, y). */
export function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, fill: string): void {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + HALF_W, y + HALF_H);
  ctx.lineTo(x, y + 2 * HALF_H);
  ctx.lineTo(x - HALF_W, y + HALF_H);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
