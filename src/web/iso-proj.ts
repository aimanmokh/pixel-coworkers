import { COLS, ROWS, TILE } from '../core/office';

/**
 * 2:1 isometric projection for Bullpen Tower. Grid +x runs screen down-right,
 * +y runs down-left. The office floor (F1) sits one storey above the street;
 * `isoPoint` gives points on F1, `groundPoint` points on the street level.
 */

export const HALF_W = 16;
export const HALF_H = 8;
export const WALL_H = 40;
/** Rows of street in front of the building (y = ROWS .. ROWS + STREET_ROWS - 1). */
export const STREET_ROWS = 5;
/** Ground reaches this many tiles left of the building so the street does not stop dead. */
export const GROUND_LEFT = 4;
export const GROUND_ROWS = ROWS + STREET_ROWS;
const SKY_H = 64;

const ORIGIN_X = (GROUND_ROWS + GROUND_LEFT) * HALF_W;
const ORIGIN_Y = SKY_H + WALL_H;

export const ISO_W = (COLS + GROUND_LEFT + GROUND_ROWS) * HALF_W;
export const ISO_H = ORIGIN_Y + (COLS + GROUND_ROWS) * HALF_H + 8;

/** Screen position (in the iso canvas) of tile point (tx, ty) on the floor. */
export function isoPoint(tx: number, ty: number): [number, number] {
  return [ORIGIN_X + (tx - ty) * HALF_W, ORIGIN_Y + (tx + ty) * HALF_H];
}

/** The floor tile under a point on the screen (the inverse of isoPoint), fractional. */
export function tileAt(sx: number, sy: number): [number, number] {
  const a = (sx - ORIGIN_X) / HALF_W;
  const b = (sy - ORIGIN_Y) / HALF_H;
  return [(a + b) / 2, (b - a) / 2];
}

/** The street is level with the office floor. */
export const groundPoint = isoPoint;

/** World pixels (as characters store them) to the iso canvas. */
export function projectWorld(x: number, y: number): [number, number] {
  return isoPoint(x / TILE, (y - 6) / TILE);
}

/** Something to draw on the floor: `box` is its footprint [x0, y0, x1, y1) in tiles, `depth` the fallback order. */
export interface Item {
  readonly depth: number;
  readonly box?: readonly [number, number, number, number];
  draw(ctx: CanvasRenderingContext2D): void;
}

const EPS = 1e-6;
const overlaps = (a0: number, a1: number, b0: number, b1: number): boolean => a0 < b1 - EPS && b0 < a1 - EPS;

/** Whether a's footprint lies wholly behind b's: past it on one axis while sharing the other, or past it on both. */
function behind(a: Item, b: Item): boolean {
  if (!a.box || !b.box) return false;
  const [ax0, ay0, ax1, ay1] = a.box;
  const [bx0, by0, bx1, by1] = b.box;
  const left = ax1 <= bx0 + EPS;
  const back = ay1 <= by0 + EPS;
  return (left && back) || (left && overlaps(ay0, ay1, by0, by1)) || (back && overlaps(ax0, ax1, bx0, bx1));
}

/**
 * Painter's order for iso. An item whose footprint lies wholly behind another's is drawn first
 * (a person in front of a wide shelf, a desk in front of a long wall); everything else, and items
 * without a footprint, follow `depth`. A topological sort, taking the shallowest ready item each
 * time; if footprints ever form a cycle the shallowest item left breaks it.
 */
export function sortItems(items: readonly Item[]): Item[] {
  const n = items.length;
  const after: number[][] = Array.from({ length: n }, () => []);
  const blockers = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (behind(items[i]!, items[j]!)) {
        after[i]!.push(j);
        blockers[j]! += 1;
      } else if (behind(items[j]!, items[i]!)) {
        after[j]!.push(i);
        blockers[i]! += 1;
      }
    }
  }
  const done = new Array<boolean>(n).fill(false);
  const out: Item[] = [];
  for (let k = 0; k < n; k++) {
    let pick = -1;
    let forced = -1;
    for (let i = 0; i < n; i++) {
      if (done[i]) continue;
      if (forced < 0 || items[i]!.depth < items[forced]!.depth) forced = i;
      if (blockers[i] === 0 && (pick < 0 || items[i]!.depth < items[pick]!.depth)) pick = i;
    }
    const at = pick >= 0 ? pick : forced;
    done[at] = true;
    out.push(items[at]!);
    for (const j of after[at]!) blockers[j]! -= 1;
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
