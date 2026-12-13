import type { FloorPlan } from '../../core/floorplan';
import type { WindowDoc } from '../../core/layout-doc/types';
import { wallSegments } from '../../core/office';
import type { Tile } from '../../core/path';
import { rectTiles } from '../../core/plan-derive';
import type { LayoutProjection } from '../layout-projection';

/**
 * A draft whose building has a new shape, drawn as a plan over the dimmed office (the office the
 * agents still work in): the floor in each room's colour, the outline, interior walls with their
 * doorways, every piece's footprint and the entrance. World frame, through the editor's projection.
 */

const VEIL = 'rgba(14, 16, 26, 0.62)';
const EDGE = '#f3e7cf';
const WALL = '#3b3448';
const DOORWAY = '#d9cbb0';
const PIECE = { fill: 'rgba(59, 52, 72, 0.78)', line: '#221d2a' };
const ENTRANCE = '#ffb224';
const WINDOW = '#9fd3ff';

type Poly = [number, number][];

function path(ctx: CanvasRenderingContext2D, pts: Poly): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

function fillTile(ctx: CanvasRenderingContext2D, proj: LayoutProjection, t: Tile, colour: string, inset = 0): void {
  path(ctx, proj.tilePolygon(t.x + inset, t.y + inset, 1 - 2 * inset, 1 - 2 * inset));
  ctx.fillStyle = colour;
  ctx.fill();
}

const roomColour = (plan: FloorPlan, t: Tile): string =>
  plan.rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => t.x >= q.x && t.x < q.x + q.w && t.y >= q.y && t.y < q.y + q.h))?.colour ?? '#c6a475';

/** Each footprint tile's edges that face outside, as canvas line segments. */
function outlineEdges(proj: LayoutProjection, tiles: readonly Tile[]): Poly[] {
  const inside = new Set(tiles.map((t) => `${t.x},${t.y}`));
  const out: Poly[] = [];
  for (const t of tiles) {
    const [a, b, c, d] = proj.tilePolygon(t.x, t.y, 1, 1);
    if (!inside.has(`${t.x},${t.y - 1}`)) out.push([a!, b!]);
    if (!inside.has(`${t.x + 1},${t.y}`)) out.push([b!, c!]);
    if (!inside.has(`${t.x},${t.y + 1}`)) out.push([c!, d!]);
    if (!inside.has(`${t.x - 1},${t.y}`)) out.push([d!, a!]);
  }
  return out;
}

function strokeSegments(ctx: CanvasRenderingContext2D, segments: readonly Poly[], colour: string, width: number): void {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (const [[x0, y0], [x1, y1]] of segments as [[number, number], [number, number]][]) {
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
  }
  ctx.stroke();
}

/** Outer windows as bright strokes along the outline edge they sit on. */
function windowEdges(proj: LayoutProjection, windows: readonly WindowDoc[]): Poly[] {
  return windows.flatMap((w) => {
    const along = w.side === 'north' || w.side === 'south';
    const [a, b, c, d] = proj.tilePolygon(w.x, w.y, along ? w.len : 1, along ? 1 : w.len);
    const edge: Record<WindowDoc['side'], Poly> = { north: [a!, b!], east: [b!, c!], south: [c!, d!], west: [d!, a!] };
    return [edge[w.side]];
  });
}

export function drawPlanPreview(ctx: CanvasRenderingContext2D, proj: LayoutProjection, plan: FloorPlan, windows: readonly WindowDoc[]): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = VEIL;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
  ctx.save();
  const tiles = plan.outline.flatMap(rectTiles);
  for (const t of tiles) fillTile(ctx, proj, t, roomColour(plan, t));
  for (const w of wallSegments(plan.wallRuns, plan.doorways)) fillTile(ctx, proj, w, w.door ? DOORWAY : WALL, w.door ? 0.3 : 0.12);
  for (const f of plan.furniture) {
    path(ctx, proj.tilePolygon(f.rect.x + 0.08, f.rect.y + 0.08, f.rect.w - 0.16, f.rect.h - 0.16));
    ctx.fillStyle = PIECE.fill;
    ctx.fill();
    ctx.strokeStyle = PIECE.line;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  strokeSegments(ctx, outlineEdges(proj, tiles), EDGE, 2);
  strokeSegments(ctx, windowEdges(proj, windows), WINDOW, 3);
  if (plan.entrance) fillTile(ctx, proj, plan.entrance, ENTRANCE, 0.18);
  ctx.restore();
}
