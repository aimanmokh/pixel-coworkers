import { roomDocAt } from '../../core/editor/building-ops';
import { dragKey, moveCommand } from '../../core/editor/commands';
import { boxOf, piecesIn } from '../../core/editor/ops';
import { selectedPieces } from '../../core/editor/selection';
import { wallSnap } from '../../core/editor/snap';
import type { DocId, LayoutDoc, Rect, Tile } from '../../core/layout-doc/types';
import { pieceRect } from '../../core/pieces';
import type { EditorApi, Tool, ToolPointer } from './api';
import { fillRects, ROOM_PICKED } from './tools/common';

/**
 * The select tool (V): click a piece to select it, or bare floor to select its room; Shift or Ctrl+click to add or take it away,
 * drag on the floor for a rubber band, drag a selected piece to move the whole selection. A drag
 * is one undo step: every move shares the drag's merge key and pointer up seals it. On drop the
 * selection is pulled flush against a wall it stopped one tile short of (when piece snap is on).
 */

interface Drag {
  readonly kind: 'drag';
  readonly ids: readonly DocId[];
  readonly from: Tile;
  /** Where the first dragged piece started: moves are computed from here, so clamping never drifts. */
  readonly anchor: { readonly id: DocId; readonly x: number; readonly y: number };
  /** The piece pressed, to select it alone on a click without a move. */
  readonly pressed: DocId;
  moved: boolean;
}

interface Band {
  readonly kind: 'band';
  readonly from: Tile;
  to: Tile;
  readonly add: boolean;
}

export const bandRect = (a: Tile, b: Tile): Rect => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 });

const pieceOf = (doc: LayoutDoc, id: DocId) => doc.furniture.find((p) => p.id === id);

export class SelectTool implements Tool {
  readonly id = 'select' as const;
  readonly label = 'Select and move';
  readonly shortcut = 'V';
  private state: Drag | Band | null = null;

  deactivate(): void {
    this.state = null;
  }

  down(p: ToolPointer, api: EditorApi): boolean {
    if (p.button !== 0) return false;
    if (p.piece === null) return this.startBand(p);
    const picked = p.piece;
    if (p.shift || p.mod) {
      api.select({ pieces: [picked] }, 'toggle');
      if (!api.selection().pieces.has(picked)) return true;
    } else if (!api.selection().pieces.has(picked)) {
      api.select({ pieces: [picked] }, 'replace');
    }
    const doc = api.doc();
    const ids = selectedPieces(api.selection(), doc);
    const first = pieceOf(doc, ids[0]!)!;
    this.state = { kind: 'drag', ids, from: p.tile, anchor: { id: first.id, x: first.x, y: first.y }, pressed: picked, moved: false };
    return true;
  }

  move(p: ToolPointer, api: EditorApi): boolean {
    const s = this.state;
    if (!s) return false;
    if (s.kind === 'band') {
      s.to = p.tile;
      api.redraw();
      return true;
    }
    const now = pieceOf(api.doc(), s.anchor.id);
    if (!now) return true;
    const dx = s.anchor.x + p.tile.x - s.from.x - now.x;
    const dy = s.anchor.y + p.tile.y - s.from.y - now.y;
    if (dx === 0 && dy === 0) return true;
    s.moved = true;
    api.run(moveCommand(api.doc(), s.ids, dx, dy, dragKey(s.ids)));
    return true;
  }

  up(p: ToolPointer, api: EditorApi): boolean {
    const s = this.state;
    this.state = null;
    if (!s) return false;
    if (s.kind === 'band') return this.endBand(s, p, api);
    if (s.moved) this.snapDrop(s, api);
    else if (!p.shift && !p.mod) api.select({ pieces: [s.pressed] }, 'replace');
    api.seal();
    return true;
  }

  draw(ctx: CanvasRenderingContext2D, api: EditorApi, poly: (x: number, y: number, w: number, h: number) => [number, number][]): void {
    const rooms = api.doc().rooms.filter((r) => api.selection().rooms.has(r.id));
    fillRects(ctx, poly, rooms.flatMap((r) => r.rects), ROOM_PICKED.fill, ROOM_PICKED.line);
    const s = this.state;
    if (s?.kind !== 'band') return;
    const r = bandRect(s.from, s.to);
    ctx.save();
    ctx.beginPath();
    poly(r.x, r.y, r.w, r.h).forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = 'rgba(120, 190, 255, 0.16)';
    ctx.strokeStyle = 'rgba(150, 205, 255, 0.95)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private startBand(p: ToolPointer): boolean {
    this.state = { kind: 'band', from: p.tile, to: p.tile, add: p.shift || p.mod };
    return true;
  }

  private endBand(s: Band, p: ToolPointer, api: EditorApi): boolean {
    const ids = piecesIn(api.doc(), bandRect(s.from, p.tile));
    const click = s.from.x === p.tile.x && s.from.y === p.tile.y;
    if (click && ids.length === 0) return this.clickRoom(s, api);
    api.select({ pieces: ids }, s.add ? 'add' : 'replace');
    api.redraw();
    return true;
  }

  /** A click on bare floor selects the room there (Shift or Ctrl adds or takes it away); outside every room it clears. */
  private clickRoom(s: Band, api: EditorApi): boolean {
    const room = roomDocAt(api.doc(), s.from);
    if (room) api.select({ rooms: [room.id] }, s.add ? 'toggle' : 'replace');
    else if (!s.add) api.select({}, 'replace');
    api.redraw();
    return true;
  }

  private snapDrop(s: Drag, api: EditorApi): void {
    if (!api.snap.pieces) return;
    const doc = api.doc();
    const moving = doc.furniture.filter((q) => s.ids.includes(q.id));
    if (moving.length === 0) return;
    const [dx, dy] = wallSnap(doc, boxOf(moving.map(pieceRect)));
    if (dx !== 0 || dy !== 0) api.run(moveCommand(doc, s.ids, dx, dy, dragKey(s.ids)));
  }
}
