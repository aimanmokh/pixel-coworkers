import type { PlanTransform } from '../../core/layout-doc/orient';
import type { PieceDoc, Tile } from '../../core/layout-doc/types';
import type { DocIssue } from '../../core/layout-doc/validate';
import { worldPiece } from '../../core/layout-doc/world';
import { expandPiece, type PlacedPiece } from '../../core/pieces';
import { rectTiles } from '../../core/plan-derive';
import type { LayoutProjection } from '../layout-projection';
import type { EditorControls } from './api';

/**
 * What the editor draws over the office, in world canvas pixels: the tiles every issue points at
 * (red for errors, amber for warnings), each selected piece's footprint (green when it fits, red
 * when it has a problem of its own) with the spots that belong to it, a placement ghost, and the
 * active tool's own marks. Everything in the draft is in the plan frame; it is turned into the
 * world frame here, through the draft's transform.
 */

const GOOD = { fill: 'rgba(95, 211, 138, 0.42)', line: '#5fd38a' };
const BAD = { fill: 'rgba(255, 70, 70, 0.55)', line: '#ff4a4a' };
const GHOST = { fill: 'rgba(255, 181, 71, 0.38)', line: '#ffb547' };

type Colours = typeof GOOD;

function tilePath(ctx: CanvasRenderingContext2D, proj: LayoutProjection, t: Tile, inset = 0): void {
  ctx.beginPath();
  proj.tilePolygon(t.x + inset, t.y + inset, 1 - 2 * inset, 1 - 2 * inset).forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

/** A world piece's footprint, filled and outlined tile by tile. */
function footprint(ctx: CanvasRenderingContext2D, proj: LayoutProjection, piece: PlacedPiece, c: Colours): void {
  ctx.fillStyle = c.fill;
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 1.5;
  for (const t of expandPiece(piece).furniture.flatMap((f) => rectTiles(f.rect))) {
    tilePath(ctx, proj, t);
    ctx.fill();
    ctx.stroke();
  }
}

/** Small diamonds on the spots a piece owns: teal for work slots, amber for chairs and desk seats. */
function ownSpots(ctx: CanvasRenderingContext2D, proj: LayoutProjection, piece: PlacedPiece): void {
  const part = expandPiece(piece);
  const mark = (t: Tile, colour: string): void => {
    tilePath(ctx, proj, t, 0.32);
    ctx.fillStyle = colour;
    ctx.fill();
  };
  for (const s of Object.values(part.slots).flat()) mark(s, '#67d4d0');
  for (const s of [...part.seats, ...(part.desk ? [part.desk.seat] : [])]) mark(s, '#ffd27a');
}

function issueTiles(ctx: CanvasRenderingContext2D, proj: LayoutProjection, t: PlanTransform, issues: readonly DocIssue[], now: number): void {
  const pulse = 0.55 + 0.25 * Math.sin(now / 220);
  ctx.lineWidth = 2;
  for (const issue of issues) {
    const warn = issue.severity === 'warning';
    ctx.strokeStyle = warn ? `rgba(255, 196, 87, ${pulse})` : `rgba(255, 107, 107, ${pulse})`;
    ctx.fillStyle = warn ? 'rgba(255, 196, 87, 0.18)' : 'rgba(255, 107, 107, 0.22)';
    for (const tile of issue.tiles) {
      tilePath(ctx, proj, t.tile(tile), 0.08);
      ctx.fill();
      ctx.stroke();
    }
  }
}

/** A plan-frame POINT (fractional) in the world frame: its tile through the transform, the rest of it turned with the plan. */
function worldPoint(t: PlanTransform, x: number, y: number): [number, number] {
  const tx = Math.min(Math.floor(x), Math.ceil(x) - 1);
  const ty = Math.min(Math.floor(y), Math.ceil(y) - 1);
  const w = t.tile({ x: tx, y: ty });
  const [fx, fy] = [x - tx, y - ty];
  const turned: Record<number, [number, number]> = { 0: [fx, fy], 90: [1 - fy, fx], 180: [1 - fx, 1 - fy], 270: [fy, 1 - fx] };
  const [u, v] = turned[t.orientation]!;
  return [w.x + u, w.y + v];
}

/** A plan-frame block of tiles (fractional allowed: edge strips) as a polygon on the canvas: what tools draw with. */
export function planPolygon(proj: LayoutProjection, t: PlanTransform): (x: number, y: number, w: number, h: number) => [number, number][] {
  return (x, y, w, h) => {
    const [ax, ay] = worldPoint(t, x, y);
    const [bx, by] = worldPoint(t, x + w, y + h);
    return proj.tilePolygon(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
  };
}

export function drawEditorOverlay(ctx: CanvasRenderingContext2D, proj: LayoutProjection, ed: EditorControls, ghost: PieceDoc | null, now: number): void {
  const t = ed.transform();
  const doc = ed.doc();
  ctx.save();
  issueTiles(ctx, proj, t, ed.issues(), now);
  for (const p of doc.furniture.filter((q) => ed.selection().pieces.has(q.id))) {
    const w = worldPiece(t, p);
    footprint(ctx, proj, w, ed.issuesOf(p.id).length > 0 ? BAD : GOOD);
    ownSpots(ctx, proj, w);
  }
  if (ghost) {
    const w = worldPiece(t, ghost);
    footprint(ctx, proj, w, GHOST);
    ownSpots(ctx, proj, w);
  }
  ctx.restore();
}
