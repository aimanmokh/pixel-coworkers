import { armPlacement, ghostPiece, ghostVerdict, placeCommand, turnPlacement, withSize, type Placement, type Verdict } from '../../../core/editor/furniture-place';
import { catalogEntry } from '../../../core/catalog';
import type { PieceDoc, Rotation } from '../../../core/layout-doc/types';
import { worldPiece } from '../../../core/layout-doc/world';
import { expandPiece, PIECES, type PieceKind } from '../../../core/pieces';
import { drawSprite, hasSprite } from '../../atlas';
import { furnitureSprite, turnedLook } from '../../iso-furniture';
import { isoPoint } from '../../iso-proj';
import type { EditorApi, EditorControls, Tool, ToolPointer } from '../api';

/**
 * The furniture tool (P; docs/EDITOR.md, builder 3). The catalog panel arms a piece (`arm`, on a
 * click or at the start of a drag out of the panel); a ghost of it follows the pointer, green
 * where it fits and red where it does not; a click places it (a release, after a drag), Shift
 * keeps placing more. R turns it clockwise, Shift+R back, S / Shift+S steps through its sizes
 * (`setSize` for a size picker), Esc stops. Placing is one undo step and selects the new piece.
 */

const FITS = { fill: 'rgba(95, 211, 138, 0.35)', line: '#5fd38a' };
const BLOCKED = { fill: 'rgba(255, 70, 70, 0.45)', line: '#ff4a4a' };
const GHOST_ALPHA = 0.6;

export interface ArmOptions {
  /** Index into the kind's sizes. */
  readonly size?: number;
  /** Armed by a drag out of the catalog: placed where the pointer is released. */
  readonly drag?: boolean;
}

export class FurnitureTool implements Tool {
  readonly id = 'furniture' as const;
  readonly label = 'Place furniture';
  readonly shortcut = 'P';
  private placing: Placement | null = null;
  private dragging = false;
  private at: readonly [number, number] | null = null;
  private shown: { ghost: PieceDoc; verdict: Verdict } | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly ed: EditorControls) {}

  /** Start placing a kind (the catalog's click or drag start). */
  arm(kind: PieceKind, opts: ArmOptions = {}): void {
    this.placing = withSize(armPlacement(kind), opts.size ?? 0);
    this.dragging = opts.drag === true;
    this.shown = null;
    if (this.ed.tool() !== this.id) this.ed.setTool(this.id);
    this.ed.deselect();
    // the status line already says "Placing an armchair" beside the tool
    this.ed.say(`Click the floor to place it. ${placingKeys(kind)}`);
    this.changed();
  }

  /** Stop placing (Esc, or another tool chosen). */
  disarm(): void {
    if (!this.placing) return;
    Object.assign(this, { placing: null, dragging: false, at: null, shown: null });
    this.changed();
  }

  armed(): Placement | null {
    return this.placing;
  }

  /** The piece that would be placed now, in the plan frame, or null. */
  ghost(): PieceDoc | null {
    return this.current()?.ghost ?? null;
  }

  /** Whether the ghost fits where it is. */
  fits(): boolean {
    return this.current()?.verdict.ok ?? false;
  }

  turn(by: Rotation): void {
    if (this.placing) this.update(turnPlacement(this.placing, by));
  }

  setSize(size: number): void {
    if (this.placing) this.update(withSize(this.placing, size));
  }

  /** The pointer left the canvas: no ghost until it is back. */
  clearGhost(): void {
    this.at = null;
    this.shown = null;
    this.ed.redraw();
  }

  /** Called when what is armed changes (for the catalog panel's highlight and size picker). */
  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  deactivate(): void {
    this.disarm();
  }

  move(p: ToolPointer, api: EditorApi): boolean {
    if (!this.placing) return false;
    this.at = p.at;
    api.redraw();
    return true;
  }

  down(p: ToolPointer, api: EditorApi): boolean {
    if (!this.placing || p.button !== 0) return false;
    if (!this.dragging) this.place(p, api);
    return true;
  }

  up(p: ToolPointer, api: EditorApi): boolean {
    if (!this.placing || !this.dragging) return this.placing !== null;
    this.dragging = false;
    this.place(p, api);
    return true;
  }

  keydown(e: KeyboardEvent): boolean {
    if (!this.placing || e.ctrlKey || e.metaKey || e.altKey) return false;
    const k = e.key.toLowerCase();
    if (k === 'r') this.turn(e.shiftKey ? 270 : 90);
    else if (k === 's') this.setSize(this.placing.size + (e.shiftKey ? -1 : 1));
    else if (e.key === 'Escape') this.stop();
    else return false;
    return true;
  }

  draw(ctx: CanvasRenderingContext2D, api: EditorApi, poly: (x: number, y: number, w: number, h: number) => [number, number][]): void {
    const now = this.current();
    if (!now) return;
    const world = worldPiece(api.transform(), now.ghost);
    ctx.save();
    const c = now.verdict.ok ? FITS : BLOCKED;
    ctx.fillStyle = c.fill;
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.5;
    // The footprint first, as a shadow on the floor, so the piece reads as standing on it
    for (const f of expandPiece(now.ghost).furniture) outline(ctx, poly(f.rect.x, f.rect.y, f.rect.w, f.rect.h));
    drawGhostSprite(ctx, expandPiece(world).furniture[0]!);
    ctx.restore();
  }

  private place(p: ToolPointer, api: EditorApi): void {
    this.at = p.at;
    const now = this.current();
    if (!now) return;
    if (!now.verdict.ok) return api.say(`Cannot place it here: ${now.verdict.message}`);
    api.run(placeCommand(now.ghost));
    api.select({ pieces: [now.ghost.id] }, 'replace');
    const label = PIECES[now.ghost.kind].label;
    if (p.shift) {
      this.shown = null;
      return api.say(`${label} placed. Click to place another, Esc to stop.`);
    }
    this.stop();
    api.say(`${label} placed. Drag it to move it, or pick another piece.`);
  }

  private stop(): void {
    this.disarm();
    if (this.ed.tool() === this.id) this.ed.setTool('select');
  }

  private update(next: Placement): void {
    if (next === this.placing) return;
    this.placing = next;
    this.shown = null;
    this.changed();
  }

  /** The ghost at the pointer and its verdict, worked out once per position, turn, size and draft. */
  private current(): { ghost: PieceDoc; verdict: Verdict } | null {
    if (!this.placing || !this.at) return null;
    const doc = this.ed.doc();
    const ghost = ghostPiece(doc, this.placing, this.at);
    const s = this.shown;
    if (s && s.ghost.x === ghost.x && s.ghost.y === ghost.y && s.ghost.id === ghost.id && s.ghost.rot === ghost.rot && s.ghost.w === ghost.w && s.ghost.h === ghost.h) return s;
    this.shown = { ghost, verdict: ghostVerdict(doc, ghost) };
    return this.shown;
  }

  private changed(): void {
    this.ed.redraw();
    for (const fn of this.listeners) fn();
  }
}

/** The keys that do something to this kind while it is armed. */
function placingKeys(kind: PieceKind): string {
  const keys = [catalogEntry(kind).rotates ? 'R turns it' : '', PIECES[kind].sizes.length > 1 ? 'S changes its size' : ''].filter(Boolean);
  return keys.length > 0 ? `${keys.join(', ')}, Esc stops.` : 'Esc stops.';
}

function outline(ctx: CanvasRenderingContext2D, pts: readonly [number, number][]): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** The ghost's own sprite, see-through, facing the way it will be placed (mirrored like the renderer does). */
function drawGhostSprite(ctx: CanvasRenderingContext2D, f: ReturnType<typeof expandPiece>['furniture'][number]): void {
  const sprite = furnitureSprite(f);
  if (!sprite || !hasSprite(sprite)) return;
  const [ax, ay] = isoPoint(f.rect.x, f.rect.y);
  const turned = turnedLook(f);
  ctx.save();
  if (turned) {
    ctx.translate(2 * (ax + turned.dx), 0);
    ctx.scale(-1, 1);
  }
  drawSprite(ctx, sprite, ax, ay, { alpha: GHOST_ALPHA, ...(turned ? { recolor: turned.recolor, recolorKey: turned.recolorKey } : {}) });
  ctx.restore();
}
