import { opCommand, type OpResult } from '../../../core/editor/building-ops';
import { editCommand } from '../../../core/layout-doc/history';
import type { LayoutDoc, Side } from '../../../core/layout-doc/types';
import type { Rect } from '../../../core/office';
import type { Tile } from '../../../core/path';
import type { EditorApi, ToolPointer } from '../api';

/**
 * What the building tools (builder 2) share: running a document op through undo (or saying why it
 * was refused), drag rectangles, which tile edge the pointer is nearest, and overlay drawing.
 */

export type Poly = (x: number, y: number, w: number, h: number) => [number, number][];
export type DocOp = (doc: LayoutDoc) => OpResult;

/**
 * Run an op as one undo step. A refusal is said on the status line and changes nothing; notes
 * (a room that went, a piece that moved) are said too. The result computed here is reused when the
 * command is applied to the same document, so an expensive op (a building turn) runs once.
 */
export function runOp(api: EditorApi, label: string, op: DocOp, mergeKey?: string): boolean {
  const base = api.doc();
  const r = op(base);
  if (!r.ok) {
    api.say(r.reason);
    return false;
  }
  if (r.doc === base) return false;
  const fallback = opCommand(label, op, mergeKey);
  api.run(editCommand(label, (d) => (d === base ? r.doc : fallback.apply(d)), mergeKey));
  if (r.notes.length > 0) api.say(r.notes.join(' '));
  return true;
}

/** The preview of an op: its document, or null when it would be refused or change nothing. */
export function preview(api: EditorApi, op: DocOp): LayoutDoc | null {
  const r = op(api.doc());
  return r.ok && r.doc !== api.doc() ? r.doc : null;
}

export const rectBetween = (a: Tile, b: Tile): Rect => ({
  x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1,
});

export const sameTile = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;

/** Is this pointer a removing one (Alt, or the right button)? */
export const erasing = (p: ToolPointer): boolean => p.alt || p.button === 2;

/** Tile sides ordered by how near the pointer is to each (fractional position within its tile). */
export function nearestSides(p: ToolPointer): Side[] {
  const dx = p.at[0] - p.tile.x;
  const dy = p.at[1] - p.tile.y;
  const d: [Side, number][] = [['north', dy], ['south', 1 - dy], ['west', dx], ['east', 1 - dx]];
  return d.sort((a, b) => a[1] - b[1]).map(([s]) => s);
}

/** How near the pointer is to a side of its tile, in tiles. */
export function distanceToSide(p: ToolPointer, side: Side): number {
  const dx = p.at[0] - p.tile.x;
  const dy = p.at[1] - p.tile.y;
  return side === 'north' ? dy : side === 'south' ? 1 - dy : side === 'west' ? dx : 1 - dx;
}

/** A simple drag: where it started and where it is now, in plan tiles. */
export interface Drag {
  readonly from: Tile;
  readonly to: Tile;
  readonly erase: boolean;
}

export const startDrag = (p: ToolPointer): Drag => ({ from: p.tile, to: p.tile, erase: erasing(p) });
export const moveDrag = (d: Drag | null, p: ToolPointer): Drag | null => (d && !sameTile(d.to, p.tile) ? { ...d, to: p.tile } : d);

export const COLOURS = {
  add: 'rgba(80, 170, 255, 0.35)',
  addLine: 'rgba(40, 120, 220, 0.95)',
  remove: 'rgba(230, 70, 60, 0.35)',
  removeLine: 'rgba(200, 40, 30, 0.95)',
  hint: 'rgba(90, 200, 120, 0.4)',
  hintLine: 'rgba(40, 150, 80, 0.95)',
} as const;

/** How a selected room is outlined (the room and select tools). */
export const ROOM_PICKED = { fill: 'rgba(255, 210, 80, 0.25)', line: 'rgba(220, 160, 20, 0.95)' } as const;

export function fillRects(ctx: CanvasRenderingContext2D, poly: Poly, rects: readonly Rect[], fill: string, stroke: string): void {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  for (const r of rects) {
    const pts = poly(r.x, r.y, r.w, r.h);
    if (pts.length === 0) continue;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export const tileRect = (t: Tile): Rect => ({ x: t.x, y: t.y, w: 1, h: 1 });

/** A thin strip along one side of a tile (fractional tiles), for drawing edges: windows, the building's sides. */
export function edgeStrip(t: Tile, side: Side, thick = 0.22): [number, number, number, number] {
  if (side === 'north') return [t.x, t.y, 1, thick];
  if (side === 'south') return [t.x, t.y + 1 - thick, 1, thick];
  if (side === 'west') return [t.x, t.y, thick, 1];
  return [t.x + 1 - thick, t.y, thick, 1];
}

export function fillStrips(ctx: CanvasRenderingContext2D, poly: Poly, strips: readonly [number, number, number, number][], fill: string): void {
  fillRects(ctx, poly, strips.map(([x, y, w, h]) => ({ x, y, w, h })), fill, fill);
}
