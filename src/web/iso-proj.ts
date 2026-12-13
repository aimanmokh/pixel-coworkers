import { FRAME, onPlanApplied } from '../core/building';
import { TILE } from '../core/office';
import { BUS_STOP_X, NEAR_LANE_Y } from './street-layout';

/**
 * 2:1 isometric projection for the office building. Grid +x runs screen down-right,
 * +y runs down-left. The office floor (F1) sits one storey above the street;
 * `isoPoint` gives points on F1, `groundPoint` points on the street level.
 *
 * The picture's size and origin follow the building's world frame (building FRAME): they are live
 * bindings, re-derived after every applyPlan, so a larger or turned office gets a larger picture.
 * Canvases sized to it call `fitPicture` before drawing.
 */

export const HALF_W = 16;
export const HALF_H = 8;
export const WALL_H = 54;
/** Rows of street in the picture (y = rows .. rows + STREET_ROWS - 1): pavement, kerb and the near lane; the far lane fades out at the edge. */
export const STREET_ROWS = 13;
/** Ground reaches this many tiles left of the building so the street does not stop dead. */
export const GROUND_LEFT = 4;
const SKY_H = 64;

/**
 * The picture is framed on the building and the near lane of the street, not on the whole ground
 * diamond: the street is wide at true scale, so its far end and far lane run off the left and
 * bottom edges (the ground is drawn past every edge, and the edges fade into the page). On the
 * left it reaches past the bus at its stop (a bus and a few tiles beyond), so the fit view, which
 * takes the stop in, never shows past the picture's edge.
 */
const BUS_ROOM = 10;
const ORIGIN_Y = SKY_H + WALL_H;

export let GROUND_ROWS: number;
let FRAME_LEFT: number;
let FRAME_BOTTOM: number;
let ORIGIN_X: number;
export let ISO_W: number;
export let ISO_H: number;

function frame(): void {
  GROUND_ROWS = FRAME.rows + STREET_ROWS;
  FRAME_LEFT = Math.max(FRAME.rows + 8, Math.ceil(NEAR_LANE_Y - BUS_STOP_X) + BUS_ROOM);
  FRAME_BOTTOM = FRAME.cols + FRAME.rows + 9;
  ORIGIN_X = FRAME_LEFT * HALF_W;
  ISO_W = (FRAME.cols + FRAME_LEFT) * HALF_W;
  ISO_H = ORIGIN_Y + FRAME_BOTTOM * HALF_H + 8;
}
frame();
onPlanApplied(frame);

/** Size a canvas to the picture (a no-op when it already is): call before drawing into a picture-sized layer. */
export function fitPicture(c: { width: number; height: number }): boolean {
  if (c.width === ISO_W && c.height === ISO_H) return false;
  c.width = ISO_W;
  c.height = ISO_H;
  return true;
}

/** The picture's first and last tile x along ground row y (its left edge, and its bottom edge). */
export function frameSpan(y: number): { from: number; to: number } {
  return { from: y - FRAME_LEFT, to: FRAME_BOTTOM - y };
}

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
  /** At night outdoors: what still gives off light (lamps, lit windows), drawn over the night tint, hidden by anything in front. */
  glow?(ctx: CanvasRenderingContext2D): void;
}

const EPS = 1e-6;

/** Footprints as flat arrays (x0, y0, x1, y1 per item; NaN when an item has none) for the hot loop. */
function boxesOf(items: readonly Item[]): Float64Array {
  const out = new Float64Array(items.length * 4).fill(NaN);
  items.forEach((it, i) => it.box && out.set(it.box, i * 4));
  return out;
}

/** Whether footprint i lies wholly behind footprint j: past it on one axis while sharing the other, or past it on both. */
function behind(b: Float64Array, i: number, j: number): boolean {
  const ax0 = b[i * 4]!, ay0 = b[i * 4 + 1]!, ax1 = b[i * 4 + 2]!, ay1 = b[i * 4 + 3]!;
  const bx0 = b[j * 4]!, by0 = b[j * 4 + 1]!, bx1 = b[j * 4 + 2]!, by1 = b[j * 4 + 3]!;
  const left = ax1 <= bx0 + EPS;
  const back = ay1 <= by0 + EPS;
  if (left && back) return true;
  if (left) return ay0 < by1 - EPS && by0 < ay1 - EPS;
  return back && ax0 < bx1 - EPS && bx0 < ax1 - EPS;
}

/** Screen columns a footprint can cover, in tiles of (x - y), with a margin for sprites wider than their box (people). */
const SCREEN_MARGIN = 1;
const screenLeft = (b: Float64Array, i: number): number => b[i * 4]! - b[i * 4 + 3]! - SCREEN_MARGIN;
const screenRight = (b: Float64Array, i: number): number => b[i * 4 + 2]! - b[i * 4 + 1]! + SCREEN_MARGIN;

/** A min-heap of item indexes by depth. */
class ReadyHeap {
  private readonly heap: number[] = [];
  constructor(private readonly depth: (i: number) => number) {}
  get size(): number {
    return this.heap.length;
  }
  push(i: number): void {
    const h = this.heap;
    h.push(i);
    for (let c = h.length - 1; c > 0; ) {
      const p = (c - 1) >> 1;
      if (this.depth(h[p]!) <= this.depth(h[c]!)) break;
      [h[p], h[c]] = [h[c]!, h[p]!];
      c = p;
    }
  }
  pop(): number {
    const h = this.heap;
    const top = h[0]!;
    const last = h.pop()!;
    if (h.length > 0) {
      h[0] = last;
      for (let p = 0; ; ) {
        const l = 2 * p + 1;
        const r = l + 1;
        let m = p;
        if (l < h.length && this.depth(h[l]!) < this.depth(h[m]!)) m = l;
        if (r < h.length && this.depth(h[r]!) < this.depth(h[m]!)) m = r;
        if (m === p) break;
        [h[p], h[m]] = [h[m]!, h[p]!];
        p = m;
      }
    }
    return top;
  }
}

/**
 * Painter's order for iso. An item whose footprint lies wholly behind another's is drawn first
 * (a person in front of a wide shelf, a desk in front of a long wall); everything else, and items
 * without a footprint, follow `depth`. A topological sort, taking the shallowest ready item each
 * time; if footprints ever form a cycle the shallowest item left breaks it.
 */
export function sortItems(items: readonly Item[]): Item[] {
  const n = items.length;
  const b = boxesOf(items);
  const after: number[][] = Array.from({ length: n }, () => []);
  const blockers = new Int32Array(n);
  const boxed = [...items.keys()].filter((i) => !Number.isNaN(b[i * 4]!)).sort((i, j) => screenLeft(b, i) - screenLeft(b, j));
  for (let a = 0; a < boxed.length; a++) {
    const i = boxed[a]!;
    const right = screenRight(b, i);
    for (let c = a + 1; c < boxed.length && screenLeft(b, boxed[c]!) <= right; c++) {
      const j = boxed[c]!;
      if (behind(b, i, j)) {
        after[i]!.push(j);
        blockers[j]! += 1;
      } else if (behind(b, j, i)) {
        after[j]!.push(i);
        blockers[i]! += 1;
      }
    }
  }
  const depth = (i: number): number => items[i]!.depth;
  const ready = new ReadyHeap(depth);
  const done = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (blockers[i] === 0) ready.push(i);
  const out: Item[] = [];
  while (out.length < n) {
    let at = -1;
    while (ready.size > 0 && at < 0) {
      const i = ready.pop();
      if (!done[i]) at = i;
    }
    if (at < 0) for (let i = 0; i < n; i++) if (!done[i] && (at < 0 || depth(i) < depth(at))) at = i;
    done[at] = 1;
    out.push(items[at]!);
    for (const j of after[at]!) if ((blockers[j]! -= 1) === 0 && !done[j]) ready.push(j);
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
