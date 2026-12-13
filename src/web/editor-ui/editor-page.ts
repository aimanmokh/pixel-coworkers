import { addCommand } from '../../core/editor/commands';
import { newPieceId } from '../../core/editor/ops';
import { centredOrigin } from '../../core/editor/snap';
import { addRotation } from '../../core/layout-doc/orient';
import { docPlan } from '../../core/layout-doc/world';
import type { LayoutDoc, PieceDoc, Rotation } from '../../core/layout-doc/types';
import type { Tile } from '../../core/path';
import { isPieceKind, pieceRect, PIECES, type PieceKind } from '../../core/pieces';
import type { ToolPointer } from '../editor/api';
import type { EditorController } from '../editor/editor';
import { drawEditorOverlay, planPolygon } from '../editor/overlay';
import { toolPointer } from '../editor/pointer';
import type { LayoutProjection } from '../layout-projection';
import { setPreviewPlan } from '../shown-plan';
import { PIECE_MIME, type EditorPage } from './host';

/**
 * The editor's page side: the stage's pointer turned into plan-frame ToolPointers for builder 1's
 * controller (which runs the active tool), catalog placement with a turnable ghost, catalog drops,
 * the marks over the office (the controller's overlay, the active tool's own drawing, and the
 * pulse on tiles an issue points at), and the draft shown in place of the office.
 */

export interface PageDeps {
  readonly stage: HTMLCanvasElement;
  toCanvas(clientX: number, clientY: number): [number, number];
  readonly projection: LayoutProjection;
  /** Open and editable (not closed, not in test mode). */
  isOpen(): boolean;
}

export interface Page extends EditorPage {
  draw(ctx: CanvasRenderingContext2D, now: number): void;
}

const FOCUS_MS = 1600;

export function createEditorPage(ctl: EditorController, deps: PageDeps): Page {
  let armed: PieceKind | null = null;
  let turn: Rotation = 0;
  let cursor: Tile | null = null;
  let at: readonly [number, number] | null = null;
  let focus: { tiles: readonly Tile[]; until: number } | null = null;

  const pointer = (e: PointerEvent | DragEvent): ToolPointer => {
    const [px, py] = deps.toCanvas(e.clientX, e.clientY);
    return toolPointer(deps.projection, ctl.doc(), ctl.transform(), px, py, { button: 'button' in e ? e.button : 0, shiftKey: e.shiftKey, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey });
  };
  const ghostAt = (kind: PieceKind, spot: readonly [number, number], doc: LayoutDoc): PieceDoc => {
    const base: PieceDoc = { id: newPieceId(doc), kind, x: 0, y: 0, ...(turn ? { rot: turn } : {}) };
    const r = pieceRect(base);
    const o = centredOrigin(spot, r.w, r.h);
    return { ...base, x: Math.max(0, o.x), y: Math.max(0, o.y), ...(PIECES[kind].seats === 'optional' ? { chairs: true } : {}) };
  };
  const place = (kind: PieceKind, spot: readonly [number, number], keep: boolean): void => {
    const piece = ghostAt(kind, spot, ctl.doc());
    ctl.run(addCommand(piece));
    ctl.seal();
    ctl.select({ pieces: [piece.id] }, 'replace');
    ctl.say(`${ctl.pieceName(piece.id)} placed.${keep ? ' Shift-click places another.' : ' Drag it to move it, R turns it.'}`);
    if (!keep) armed = null;
  };

  const { stage } = deps;
  stage.addEventListener('pointerdown', (e) => {
    if (!deps.isOpen()) return;
    const p = pointer(e);
    if (armed && e.button === 0) return place(armed, p.at, e.shiftKey);
    if (ctl.pointerDown(p)) stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!deps.isOpen()) return;
    const p = pointer(e);
    cursor = p.tile;
    at = p.at;
    if (!armed && !ctl.pointerMove(p)) stage.style.cursor = p.piece !== null ? 'grab' : 'default';
    ctl.redraw();
  });
  stage.addEventListener('pointerup', (e) => {
    if (!deps.isOpen()) return;
    ctl.pointerUp(pointer(e));
    ctl.seal();
  });
  stage.addEventListener('pointerleave', () => deps.isOpen() && ((cursor = null), (at = null)));
  stage.addEventListener('dragover', (e) => {
    if (!deps.isOpen() || !e.dataTransfer?.types.includes(PIECE_MIME)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });
  stage.addEventListener('drop', (e) => {
    const kind = e.dataTransfer?.getData(PIECE_MIME);
    if (!deps.isOpen() || !kind || !isPieceKind(kind)) return;
    e.preventDefault();
    place(kind, pointer(e).at, false);
  });

  return {
    arm(kind) {
      armed = kind;
      turn = 0;
      if (kind) ctl.say(`Click the floor to place a ${PIECES[kind].label.toLowerCase()}. R turns it, Shift-click places more, Esc stops.`);
      ctl.redraw();
    },
    armed: () => armed,
    turnArmed: (by) => void (turn = addRotation(turn, by)),
    cursor: () => cursor,
    focusTiles: (tiles) => void (focus = { tiles, until: performance.now() + FOCUS_MS }),
    preview: (doc) => setPreviewPlan(doc ? docPlan(doc) : null),
    draw(ctx, now) {
      const ghost = armed && at ? ghostAt(armed, at, ctl.doc()) : null;
      drawEditorOverlay(ctx, deps.projection, ctl, ghost, now);
      const poly = planPolygon(deps.projection, ctl.transform());
      if (!armed) ctl.activeTool().draw?.(ctx, ctl, poly);
      if (focus && now < focus.until) drawFocus(ctx, poly, focus.tiles, now);
    },
  };
}

function drawFocus(ctx: CanvasRenderingContext2D, poly: (x: number, y: number, w: number, h: number) => [number, number][], tiles: readonly Tile[], now: number): void {
  const pulse = 0.3 + 0.3 * Math.abs(Math.sin(now / 140));
  ctx.save();
  ctx.fillStyle = `rgba(255, 178, 36, ${pulse})`;
  ctx.strokeStyle = '#ffb224';
  ctx.lineWidth = 1.5;
  for (const t of tiles) {
    ctx.beginPath();
    poly(t.x, t.y, 1, 1).forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
