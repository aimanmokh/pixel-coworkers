import type { Tile } from '../../core/path';
import { isPieceKind } from '../../core/pieces';
import type { ToolPointer } from '../editor/api';
import type { EditorController } from '../editor/editor';
import { drawEditorOverlay, planPolygon } from '../editor/overlay';
import { toolPointer } from '../editor/pointer';
import type { FurnitureTool } from '../editor/tools/furniture';
import type { LayoutProjection } from '../layout-projection';
import { drawPlanPreview } from '../editor/plan-preview';
import { planBounds, setEditorSubject } from '../editor-frame';
import { DraftPreview } from './live-office';
import { PIECE_MIME, type EditorPage } from './host';

/**
 * The editor's page side: the stage's pointer turned into plan-frame ToolPointers for builder 1's
 * controller (which runs the active tool, builder 3's furniture tool among them), catalog drags
 * fed to the furniture tool (armed on drag start, its ghost following dragover, placed on drop),
 * the marks over the office (the controller's overlay, the active tool's own drawing, and the
 * pulse on tiles an issue points at), and the draft shown in place of the office, or as a plan
 * over it when its building has a new shape (DraftPreview: never live until Try it or Save).
 */

export interface PageDeps {
  readonly stage: HTMLCanvasElement;
  toCanvas(clientX: number, clientY: number): [number, number];
  readonly projection: LayoutProjection;
  readonly furniture: FurnitureTool;
  /** Open and editable (not closed, not in test mode). */
  isOpen(): boolean;
}

export interface Page extends EditorPage {
  draw(ctx: CanvasRenderingContext2D, now: number): void;
}

const FOCUS_MS = 1600;

export function createEditorPage(ctl: EditorController, deps: PageDeps): Page {
  let cursor: Tile | null = null;
  let focus: { tiles: readonly Tile[]; until: number } | null = null;
  const { furniture } = deps;
  const draft = new DraftPreview((text) => ctl.say(text), () => ctl.status());

  const pointer = (e: PointerEvent | DragEvent): ToolPointer => {
    const [px, py] = deps.toCanvas(e.clientX, e.clientY);
    return toolPointer(deps.projection, ctl.doc(), ctl.transform(), px, py, { button: 'button' in e ? e.button : 0, shiftKey: e.shiftKey, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey });
  };
  listenPointer(ctl, deps, pointer, (t) => (cursor = t));
  listenDrops(ctl, deps, pointer);

  return {
    arm(kind, opts) {
      if (kind) furniture.arm(kind, opts);
      else furniture.disarm();
      if (!kind && ctl.tool() === 'furniture') ctl.setTool('select');
    },
    armed: () => furniture.armed()?.kind ?? null,
    cursor: () => cursor,
    focusTiles: (tiles) => void (focus = { tiles, until: performance.now() + FOCUS_MS }),
    preview(doc) {
      draft.preview(doc);
      // the camera frames a reshaped draft's plan with the building when it is next asked to (editor-frame.ts)
      const shaped = doc ? draft.plan() : null;
      setEditorSubject(shaped ? planBounds(deps.projection, shaped.outline) : null);
    },
    draw(ctx, now) {
      const reshaped = draft.plan();
      if (reshaped) drawPlanPreview(ctx, deps.projection, reshaped, draft.windows());
      drawEditorOverlay(ctx, deps.projection, ctl, null, now);
      const poly = planPolygon(deps.projection, ctl.transform());
      ctl.activeTool().draw?.(ctx, ctl, poly);
      if (focus && now < focus.until) drawFocus(ctx, poly, focus.tiles, now);
    },
  };
}

type PointerOf = (e: PointerEvent | DragEvent) => ToolPointer;

function listenPointer(ctl: EditorController, deps: PageDeps, pointer: PointerOf, setCursor: (t: Tile | null) => void): void {
  const { stage, furniture } = deps;
  stage.addEventListener('pointerdown', (e) => {
    if (deps.isOpen() && ctl.pointerDown(pointer(e))) stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!deps.isOpen()) return;
    const p = pointer(e);
    setCursor(p.tile);
    if (!ctl.pointerMove(p)) stage.style.cursor = p.piece !== null ? 'grab' : 'default';
    ctl.redraw();
  });
  stage.addEventListener('pointerup', (e) => {
    if (!deps.isOpen()) return;
    ctl.pointerUp(pointer(e));
    ctl.seal();
  });
  stage.addEventListener('pointerleave', () => {
    if (!deps.isOpen()) return;
    setCursor(null);
    furniture.clearGhost();
  });
}

/** A card dragged out of the catalog: the furniture tool was armed for a drag; its ghost follows and the drop places it. */
function listenDrops(ctl: EditorController, deps: PageDeps, pointer: PointerOf): void {
  const { stage, furniture } = deps;
  const dragging = (e: DragEvent): boolean => deps.isOpen() && (e.dataTransfer?.types.includes(PIECE_MIME) ?? false);
  stage.addEventListener('dragover', (e) => {
    if (!dragging(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    ctl.pointerMove(pointer(e));
  });
  stage.addEventListener('dragleave', () => deps.isOpen() && furniture.clearGhost());
  stage.addEventListener('drop', (e) => {
    const kind = e.dataTransfer?.getData(PIECE_MIME);
    if (!deps.isOpen() || !kind || !isPieceKind(kind)) return;
    e.preventDefault();
    if (furniture.armed()?.kind !== kind) furniture.arm(kind, { drag: true });
    ctl.pointerUp(pointer(e));
    ctl.seal();
  });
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
