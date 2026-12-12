import { MAIN_SHELL } from '../core/floors/main';
import { addPiece, canUndo, moved, movePiece, newDraft, pieceAt, removePiece, setChairs, setFloor, undo, type Draft } from '../core/layout-draft';
import { checkLayout, defaultLayout, layoutPlan, validateLayout, type LayoutFile, type LayoutIssue } from '../core/layout-file';
import { pieceRect, PIECES, type PieceKind, type PlacedPiece } from '../core/pieces';
import { configOf, saveConfig } from './config';
import { tileAt } from './iso-proj';
import { exportLayout, importLayoutFile, importLayoutText, type ImportResult } from './layout-io';
import { drawLayoutOverlay } from './layout-overlay';
import { LayoutPanel } from './layout-panel';
import { setPreviewPlan } from './shown-plan';

/**
 * The office layout editor: add, move and delete furniture and repaint room floors on a draft,
 * drawn live in place of the office while it is open. Save sends the draft to the server (which
 * checks it again and tells every open view); Cancel throws it away. The office's people keep
 * working on the saved layout until then.
 */

export interface EditorHost {
  readonly stage: HTMLCanvasElement;
  readonly root: HTMLElement;
  readonly toggle: HTMLButtonElement;
  /** Iso canvas pixel under a pointer position. */
  toIso(clientX: number, clientY: number): [number, number];
}

interface Drag {
  readonly index: number;
  readonly dx: number;
  readonly dy: number;
  readonly base: LayoutFile;
  at: { x: number; y: number };
}

const ROOMS = MAIN_SHELL.rooms.filter((r) => !r.outdoor).map((r) => r.name);
/** How far above a footprint (in iso px) a click on a tall sprite still selects it. */
const PICK_REACH = 44;

export class LayoutEditor {
  private open = false;
  private draft: Draft = newDraft(defaultLayout());
  private start: LayoutFile = defaultLayout();
  private selected: number | null = null;
  private placing: PieceKind | null = null;
  private ghost: PlacedPiece | null = null;
  private drag: Drag | null = null;
  private room = ROOMS[0]!;
  private issues: readonly LayoutIssue[] = [];
  private status = '';
  private confirmCancel = false;
  private readonly panel: LayoutPanel;

  constructor(private readonly host: EditorHost) {
    this.panel = new LayoutPanel(host.root, {
      pick: (kind) => this.pick(kind),
      remove: () => this.removeSelected(),
      chairs: (on) => this.selected !== null && this.commit(setChairs(this.draft, this.selected, on)),
      room: (name) => this.setRoom(name),
      floor: (sprite) => this.commit(setFloor(this.draft, this.room, sprite)),
      issue: (i) => this.showIssue(i),
      undo: () => this.undo(),
      exportJson: () => void this.exportJson(),
      importFile: (file) => void importLayoutFile(file).then((r) => this.load(r)),
      importText: (text) => this.load(importLayoutText(text)),
      cancel: () => this.cancel(),
      save: () => void this.save(),
    });
    host.toggle.addEventListener('click', () => (this.open ? this.cancel() : this.show()));
    this.listen();
  }

  isOpen(): boolean {
    return this.open;
  }

  show(): void {
    this.start = validateLayout(configOf('layout')) ?? defaultLayout();
    this.draft = newDraft(this.start);
    Object.assign(this, { open: true, selected: null, placing: null, ghost: null, drag: null, status: '', confirmCancel: false });
    this.host.root.hidden = false;
    this.host.toggle.setAttribute('aria-pressed', 'true');
    this.refresh();
  }

  close(): void {
    this.open = false;
    this.drag = null;
    this.host.root.hidden = true;
    this.host.toggle.setAttribute('aria-pressed', 'false');
    this.host.stage.style.cursor = 'default';
    setPreviewPlan(null);
  }

  /** Draw the editor's marks over the office (iso canvas coordinates). */
  draw(ctx: CanvasRenderingContext2D, now: number): void {
    if (!this.open) return;
    const layout = this.shown();
    const selected = this.selected !== null ? (layout.furniture[this.selected] ?? null) : null;
    const selectedBad = this.issues.some((i) => i.piece === this.selected);
    drawLayoutOverlay(ctx, { selected, selectedBad, issues: this.issues, ghost: this.ghost }, now);
  }

  private shown(): LayoutFile {
    const d = this.drag;
    return d ? moved(d.base, d.index, d.at.x - d.dx, d.at.y - d.dy) : this.draft.layout;
  }

  private dirty(): boolean {
    return JSON.stringify(this.draft.layout) !== JSON.stringify(this.start);
  }

  private refresh(): void {
    const layout = this.shown();
    this.issues = checkLayout(MAIN_SHELL, layout);
    setPreviewPlan(layoutPlan(layout));
    const p = this.selected !== null ? layout.furniture[this.selected] : undefined;
    this.panel.render({
      placing: this.placing,
      selected: p ? { kind: p.kind, x: p.x, y: p.y, chairs: p.chairs === true } : null,
      rooms: ROOMS,
      room: this.room,
      floor: layout.floors[this.room] ?? MAIN_SHELL.rooms.find((r) => r.name === this.room)?.floor ?? '',
      issues: this.issues,
      canUndo: canUndo(this.draft),
      dirty: this.dirty(),
      confirmCancel: this.confirmCancel,
      status: this.status,
    });
  }

  private commit(next: Draft, status = ''): void {
    this.draft = next;
    this.status = status;
    this.confirmCancel = false;
    this.refresh();
  }

  private pick(kind: PieceKind): void {
    this.placing = this.placing === kind ? null : kind;
    this.selected = null;
    this.ghost = null;
    this.refresh();
  }

  private removeSelected(): void {
    if (this.selected === null) return;
    const label = PIECES[this.draft.layout.furniture[this.selected]!.kind].label;
    const next = removePiece(this.draft, this.selected);
    this.selected = null;
    this.commit(next, `${label} removed.`);
  }

  private undo(): void {
    if (!canUndo(this.draft)) return;
    this.selected = null;
    this.commit(undo(this.draft), 'Undone.');
  }

  private nudge(dx: number, dy: number): void {
    const p = this.selected !== null ? this.draft.layout.furniture[this.selected] : undefined;
    if (p) this.commit(movePiece(this.draft, this.selected!, p.x + dx, p.y + dy));
  }

  private setRoom(name: string): void {
    this.room = name;
    this.refresh();
  }

  private showIssue(i: number): void {
    const issue = this.issues[i];
    if (issue?.piece === undefined) return;
    this.selected = issue.piece;
    this.placing = null;
    this.refresh();
  }

  private roomAt(x: number, y: number): string | undefined {
    return MAIN_SHELL.rooms.find((r) => !r.outdoor && [r.rect, ...(r.more ?? [])].some((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h))?.name;
  }

  /** The tile under the pointer, and the piece there (or just above, for a click on a tall sprite). */
  private hit(e: PointerEvent): { tile: { x: number; y: number }; piece: number | null } {
    const [ix, iy] = this.host.toIso(e.clientX, e.clientY);
    const [fx, fy] = tileAt(ix, iy);
    const tile = { x: Math.floor(fx), y: Math.floor(fy) };
    for (let h = 0; h <= PICK_REACH; h += 4) {
      const [tx, ty] = tileAt(ix, iy + h);
      const piece = pieceAt(this.draft.layout, Math.floor(tx), Math.floor(ty));
      if (piece !== null) return { tile, piece };
    }
    return { tile, piece: null };
  }

  private newPiece(kind: PieceKind, at: { x: number; y: number }): PlacedPiece {
    const [w, h] = PIECES[kind].sizes[0]!;
    const base: PlacedPiece = { kind, x: at.x - Math.floor((w - 1) / 2), y: at.y - Math.floor((h - 1) / 2) };
    return PIECES[kind].seats === 'optional' ? { ...base, chairs: true } : base;
  }

  private down(e: PointerEvent): void {
    const { tile, piece } = this.hit(e);
    if (this.placing) {
      const p = this.newPiece(this.placing, tile);
      this.selected = this.draft.layout.furniture.length;
      this.ghost = null;
      this.commit(addPiece(this.draft, p), `${PIECES[p.kind].label} placed.${e.shiftKey ? '' : ' Pick another piece, or drag this one.'}`);
      if (!e.shiftKey) this.placing = null;
      return this.refresh();
    }
    this.selected = piece;
    if (piece === null) return this.refresh();
    const p = this.draft.layout.furniture[piece]!;
    this.room = this.roomAt(p.x, p.y) ?? this.room;
    this.drag = { index: piece, dx: tile.x - p.x, dy: tile.y - p.y, base: this.draft.layout, at: tile };
    this.host.stage.setPointerCapture(e.pointerId);
    this.refresh();
  }

  private move(e: PointerEvent): void {
    const { tile, piece } = this.hit(e);
    if (this.drag) {
      if (tile.x === this.drag.at.x && tile.y === this.drag.at.y) return;
      this.drag.at = tile;
      return this.refresh();
    }
    if (this.placing) {
      const ghost = this.newPiece(this.placing, tile);
      if (this.ghost && pieceRect(this.ghost).x === ghost.x && pieceRect(this.ghost).y === ghost.y) return;
      this.ghost = ghost;
      return;
    }
    this.host.stage.style.cursor = piece !== null ? 'grab' : 'default';
  }

  private up(): void {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    const p = d.base.furniture[d.index]!;
    const x = d.at.x - d.dx;
    const y = d.at.y - d.dy;
    if (x !== p.x || y !== p.y) this.commit(movePiece(this.draft, d.index, x, y));
    else this.refresh();
  }

  private key(e: KeyboardEvent): boolean {
    const typing = (e.target as HTMLElement | null)?.closest('input, textarea, select');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) return this.undo(), true;
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return false;
    const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (arrows[e.key] && this.selected !== null) return this.nudge(...arrows[e.key]!), true;
    if (e.key === 'Delete' || e.key === 'Backspace') return this.removeSelected(), true;
    if (e.key === 'Escape') return this.escape(), true;
    if (e.key === 'e' || e.key === 'E') return this.cancel(), true;
    return false;
  }

  private escape(): void {
    if (this.placing || this.selected !== null) {
      Object.assign(this, { placing: null, selected: null, ghost: null });
      return this.refresh();
    }
    this.cancel();
  }

  private listen(): void {
    const stage = this.host.stage;
    stage.addEventListener('pointerdown', (e) => this.open && e.button === 0 && this.down(e));
    stage.addEventListener('pointermove', (e) => this.open && this.move(e));
    stage.addEventListener('pointerup', () => this.open && this.up());
    stage.addEventListener('pointerleave', () => this.open && (this.ghost = null));
    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.open || !this.key(e)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
      },
      { capture: true },
    );
  }

  private cancel(): void {
    if (this.dirty() && !this.confirmCancel) {
      this.confirmCancel = true;
      this.status = 'You have unsaved changes. Press Cancel again to discard them.';
      return this.refresh();
    }
    this.close();
  }

  private load(r: ImportResult): void {
    if (!r.ok) return Object.assign(this, { status: r.error }), this.refresh();
    this.selected = null;
    this.panel.hidePaste();
    this.commit({ layout: r.layout, past: [...this.draft.past, this.draft.layout] }, 'Layout loaded. Save to use it.');
  }

  private async exportJson(): Promise<void> {
    this.status = `Export: ${(await exportLayout(this.draft.layout)).toLowerCase()}.`;
    this.refresh();
  }

  private async save(): Promise<void> {
    if (this.issues.length > 0) {
      this.status = 'Fix the problems listed above before saving.';
      this.refresh();
      return this.panel.focusProblems();
    }
    try {
      await saveConfig('layout', this.draft.layout);
      this.close();
    } catch (err) {
      this.status = err instanceof Error ? err.message : 'Saving failed.';
      this.refresh();
    }
  }
}
