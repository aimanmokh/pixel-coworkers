import type { LayoutIssue } from '../core/layout-file';
import type { Tile } from '../core/path';
import { expandPiece, type PlacedPiece } from '../core/pieces';
import { rectTiles } from '../core/plan-derive';
import type { LayoutProjection } from './layout-projection';

/**
 * What the layout editor draws over the office: the selected piece's footprint (green when it
 * fits, red when it does not), the spots that belong to it (where people stand or sit to use it),
 * and every tile a problem points at.
 */

export interface OverlayState {
  readonly selected: PlacedPiece | null;
  /** The selected piece has a problem of its own. */
  readonly selectedBad: boolean;
  readonly issues: readonly LayoutIssue[];
  /** The tile under the pointer, while placing a new piece. */
  readonly ghost: PlacedPiece | null;
}

const GOOD = { fill: 'rgba(95, 211, 138, 0.42)', line: '#5fd38a' };
const BAD = { fill: 'rgba(255, 70, 70, 0.55)', line: '#ff4a4a' };
const GHOST = { fill: 'rgba(255, 181, 71, 0.38)', line: '#ffb547' };

let proj: LayoutProjection;

function tilePath(ctx: CanvasRenderingContext2D, t: Tile, inset = 0): void {
  ctx.beginPath();
  proj.tilePolygon(t.x + inset, t.y + inset, 1 - 2 * inset, 1 - 2 * inset).forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

function footprint(ctx: CanvasRenderingContext2D, piece: PlacedPiece, colours: { fill: string; line: string }): void {
  const tiles = expandPiece(piece).furniture.flatMap((f) => rectTiles(f.rect));
  ctx.fillStyle = colours.fill;
  ctx.strokeStyle = colours.line;
  ctx.lineWidth = 1.5;
  for (const t of tiles) {
    tilePath(ctx, t);
    ctx.fill();
    ctx.stroke();
  }
}

/** Small diamonds on the spots a piece owns: teal for work slots, amber for chairs and desk seats. */
function ownSpots(ctx: CanvasRenderingContext2D, piece: PlacedPiece): void {
  const part = expandPiece(piece);
  const mark = (t: Tile, colour: string): void => {
    tilePath(ctx, t, 0.32);
    ctx.fillStyle = colour;
    ctx.fill();
  };
  for (const s of Object.values(part.slots).flat()) mark(s, '#67d4d0');
  for (const s of [...part.seats, ...(part.desk ? [part.desk.seat] : [])]) mark(s, '#ffd27a');
}

function issueTiles(ctx: CanvasRenderingContext2D, issues: readonly LayoutIssue[], t: number): void {
  const pulse = 0.55 + 0.25 * Math.sin(t / 220);
  ctx.strokeStyle = `rgba(255, 107, 107, ${pulse})`;
  ctx.fillStyle = 'rgba(255, 107, 107, 0.22)';
  ctx.lineWidth = 2;
  for (const tile of issues.flatMap((i) => i.tiles)) {
    tilePath(ctx, tile, 0.08);
    ctx.fill();
    ctx.stroke();
  }
}

/** Draw the editor's marks onto the view's canvas, after the office itself. */
export function drawLayoutOverlay(ctx: CanvasRenderingContext2D, projection: LayoutProjection, s: OverlayState, t: number): void {
  proj = projection;
  ctx.save();
  issueTiles(ctx, s.issues, t);
  if (s.selected) {
    footprint(ctx, s.selected, s.selectedBad ? BAD : GOOD);
    ownSpots(ctx, s.selected);
  }
  if (s.ghost) {
    footprint(ctx, s.ghost, GHOST);
    ownSpots(ctx, s.ghost);
  }
  ctx.restore();
}
