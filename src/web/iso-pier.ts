import { drawBaked } from './baked';
import { isoPoint, WALL_H, type Item } from './iso-proj';
import { pixelColumn, pixelEdge, pixelPoly, type Pt } from './iso-pixel';
import { LOW_WALL_H, shade, type Run } from './iso-walls';
import { drawBoxSnow } from './wall-snow';

/**
 * Solid piers where the building's walls change height or meet (FRONT-02, FRONT-09): where a tall
 * outer wall stops and the low sill or a terrace railing carries on, a pier the full wall height
 * closes the corner, so the tall wall never ends in a paper-thin edge over the sill; where an
 * interior wall runs into the front facade, a solid pier at sill height takes its end. Pure
 * geometry plus a small painter, in the outer walls' colours.
 */

export interface Pier {
  /** Footprint [x0, y0, x1, y1) in tiles. */
  readonly box: readonly [number, number, number, number];
  /** Height above the floor, px. */
  readonly h: number;
  /** Which wall it ends: the tall left wall, the tall back wall, or an interior wall at the facade. */
  readonly side: 'left' | 'back' | 'junction';
}

export interface PierOptions {
  inside(x: number, y: number): boolean;
  outdoor(x: number, y: number): boolean;
  /** The tall back wall's row (the footprint's backmost y). */
  readonly backRow: number;
  readonly cols: number;
  readonly rows: number;
}

/** The tall walls stand this far behind the footprint's back edges, the facade this far in front of its front edges. */
const BACK_T = 0.1;
const SILL_T = 0.18;
/** How far a corner pier reaches along the sill, and back along the tall wall. */
const ALONG = 0.5;
const BACK = 0.4;

/** A low edge (the facade sill, or a railing) carries on past tile (x, y) of a tall wall. */
const lowNext = (o: PierOptions, x: number, y: number): boolean => !o.inside(x, y) || o.outdoor(x, y);
const tall = (o: PierOptions, x: number, y: number): boolean => o.inside(x, y) && !o.outdoor(x, y);

/** Piers at the ends of the tall left wall (x = 1) and the tall back wall (y = backRow) where a low edge carries on. */
export function cornerPiers(o: PierOptions): Pier[] {
  const out: Pier[] = [];
  for (let y = o.backRow; y < o.rows; y++) {
    if (!tall(o, 1, y) || !lowNext(o, 1, y + 1)) continue;
    const front = o.inside(1, y + 1) ? y + 1 : y + 1 + SILL_T;
    out.push({ side: 'left', h: WALL_H, box: [1 - BACK_T, y + 1 - BACK, 1 + ALONG, front] });
  }
  for (let x = 1; x < o.cols; x++) {
    if (!tall(o, x, o.backRow) || !lowNext(o, x + 1, o.backRow)) continue;
    // Beside a railing the pier stops at the rail's first post; at the side facade it covers the sill's end.
    const end = o.inside(x + 1, o.backRow) ? x + 1 : x + 1 + SILL_T;
    out.push({ side: 'back', h: WALL_H, box: [x + 1 - BACK, o.backRow - BACK_T, end, o.backRow + ALONG] });
  }
  return out;
}

/** A solid pier at sill height where an interior wall (its line at `line`, along y) meets the front facade at row `front`. */
export function junctionPier(line: number, front: number): Pier {
  return { side: 'junction', h: LOW_WALL_H, box: [line - 0.25, front + 1 - 0.3, line + 0.25, front + 1 + SILL_T] };
}

const overlaps = (a0: number, a1: number, b0: number, b1: number): boolean => a0 < b1 && b0 < a1;

/**
 * A facade run starts or ends at a pier's face (so the pier is drawn whole and the sill butts into
 * it), its end no longer free. A junction pier on the run's last tile ends it; one on the tile
 * before its first starts it (the run beside the junction no longer reaches over it).
 */
export function trimToPiers(run: Run, piers: readonly Pier[]): Run {
  const [x0, y0, x1, y1] = run.box;
  const [lo, hi, a0, a1] = run.axis === 'x' ? [x0, x1, y0, y1] : [y0, y1, x0, x1];
  let [from, to, open0, open1] = [lo, hi, run.open[0], run.open[1]];
  const last = run.from + run.paints.length - 1;
  for (const p of piers) {
    const [p0, p1, q0, q1] = run.axis === 'x' ? [p.box[0], p.box[2], p.box[1], p.box[3]] : [p.box[1], p.box[3], p.box[0], p.box[2]];
    if (!overlaps(a0, a1, q0, q1)) continue;
    if (p.side === 'junction') {
      const tile = Math.floor((p0 + p1) / 2);
      if (tile === run.from - 1 && p1 > from) [from, open0] = [p1, false];
      if (tile === last && p0 < to) [to, open1] = [p0, false];
      continue;
    }
    if (p0 <= from + 1e-6 && p1 > from) [from, open0] = [p1, false];
    if (p1 >= to - 1e-6 && p0 < to) [to, open1] = [p0, false];
  }
  if (from === lo && to === hi) return run;
  const box: Run['box'] = run.axis === 'x' ? [from, y0, to, y1] : [x0, from, x1, to];
  return { ...run, box, open: [open0, open1] };
}

/** The piers that touch a run's footprint. */
export function piersOf(run: Run, piers: readonly Pier[]): Pier[] {
  const [x0, y0, x1, y1] = run.box;
  return piers.filter((p) => overlaps(x0 - 0.05, x1 + 0.05, p.box[0], p.box[2]) && overlaps(y0 - 0.05, y1 + 0.05, p.box[1], p.box[3]));
}

/** The pier's paint: the facade's lit face toward the street, its shaded side, the warm white cap and the outline on the silhouette. */
export interface PierPaint {
  readonly face: string;
  readonly cap: string;
  readonly ink: string;
}

export const PIER_PAINT: PierPaint = { face: '#efe6d6', cap: '#fbf6ee', ink: '#2a2233' };

const up = (p: Pt, h: number): Pt => [p[0], p[1] - h];

/** Paint a pier: its two camera-facing faces, its cap, a crisp cap edge and the outline where it meets the sky or the lawn. */
export function drawPier(g: CanvasRenderingContext2D, p: Pier, paint: PierPaint = PIER_PAINT): void {
  const [x0, y0, x1, y1] = p.box;
  const [a, b, c, d] = [isoPoint(x0, y0), isoPoint(x1, y0), isoPoint(x1, y1), isoPoint(x0, y1)];
  const h = p.h;
  pixelPoly(g, [d, c, up(c, h), up(d, h)], paint.face);
  pixelPoly(g, [b, c, up(c, h), up(b, h)], shade(paint.face, 0.86));
  pixelPoly(g, [d, c, up(c, 2), up(d, 2)], shade(paint.face, 0.8));
  pixelPoly(g, [b, c, up(c, 2), up(b, 2)], shade(paint.face, 0.74));
  pixelPoly(g, [up(a, h), up(b, h), up(c, h), up(d, h)], paint.cap);
  pixelEdge(g, up(d, h), up(c, h), shade(paint.face, 0.62));
  pixelEdge(g, up(b, h), up(c, h), shade(paint.face, 0.62));
  pixelColumn(g, c[0] - 1, c[1] - h, c[1], shade(paint.face, 0.7));
  if (p.side === 'junction') return;
  // The outer silhouette: the cap's back edges and the corner facing out of the building.
  pixelEdge(g, up(a, h + 1), up(b, h + 1), paint.ink);
  pixelEdge(g, up(d, h + 1), up(a, h + 1), paint.ink);
  if (p.side === 'left') groundFoot(g, d, c, h, paint);
  else pixelColumn(g, b[0], b[1] - h - 1, b[1] + 1, paint.ink);
}

/** Under the floor's slab the street face carries on down to the ground, so the corner pier stands on it, not on the slab's lip. */
const SLAB = 10;

function groundFoot(g: CanvasRenderingContext2D, d: Pt, c: Pt, h: number, paint: PierPaint): void {
  const dd: Pt = [d[0], d[1] + SLAB];
  const dc: Pt = [c[0], c[1] + SLAB];
  pixelPoly(g, [d, c, dc, dd], shade(paint.face, 0.8));
  pixelColumn(g, c[0] - 1, c[1], dc[1], shade(paint.face, 0.7));
  pixelEdge(g, [dd[0], dd[1] + 1], [dc[0], dc[1] + 1], paint.ink);
  pixelColumn(g, d[0] - 1, d[1] - h - 1, dd[1] + 2, paint.ink);
}

/** A pier, with the snow on its cap when it snows. */
function paintPier(ctx: CanvasRenderingContext2D, p: Pier, paint: PierPaint, snow: boolean): void {
  const [x0, y0, x1, y1] = p.box;
  const [a, b, c, d] = [isoPoint(x0, y0), isoPoint(x1, y0), isoPoint(x1, y1), isoPoint(x0, y1)];
  const bounds = { x0: d[0] - 3, y0: a[1] - p.h - 6, x1: b[0] + 3, y1: c[1] + SLAB + 4 };
  drawBaked(ctx, `pier|${p.box.join(',')}|${p.h}|${p.side}|${paint.face}|${paint.cap}|${paint.ink}|${snow}`, bounds, (g) => {
    drawPier(g, p, paint);
    if (snow) drawBoxSnow(g, p.box, p.h);
  });
}

/** A wall item that draws its piers first, so the sill butts into them (piers are solid: they never fade). */
export function withPiers(item: Item, piers: readonly Pier[], paint: (p: Pier) => PierPaint = () => PIER_PAINT, snow = false): Item {
  if (piers.length === 0) return item;
  return {
    ...item,
    draw: (ctx) => {
      for (const p of piers.filter((q) => q.side !== 'junction')) paintPier(ctx, p, paint(p), snow);
      item.draw(ctx);
      for (const p of piers.filter((q) => q.side === 'junction')) paintPier(ctx, p, paint(p), snow);
    },
  };
}

/** A pier on its own as a sortable item (the back wall's end over the terrace railing). */
export function pierItem(p: Pier, paint: PierPaint = PIER_PAINT, snow = false): Item {
  const [, , x1, y1] = p.box;
  return { depth: x1 + y1 - 1, box: p.box, draw: (ctx) => paintPier(ctx, p, paint, snow) };
}
