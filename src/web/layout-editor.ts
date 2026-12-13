import { addCommand, floorCommand, propsCommand } from '../core/editor/commands';
import { hasErrors } from '../core/editor/live-check';
import { newPieceId, roomAt } from '../core/editor/ops';
import { centredOrigin } from '../core/editor/snap';
import { defaultDoc } from '../core/layout-doc/default-doc';
import type { LayoutDoc, PieceDoc } from '../core/layout-doc/types';
import { docPlan } from '../core/layout-doc/world';
import { pieceSize, PIECES, type PieceKind } from '../core/pieces';
import { LEGACY_STORE, exportDoc, importDocText, type DocImport, type DocStore } from './editor/doc-store';
import type { ToolPointer } from './editor/api';
import { EditorController } from './editor/editor';
import { drawEditorOverlay, planPolygon } from './editor/overlay';
import { toolPointer } from './editor/pointer';
import { LayoutPanel, type PanelState } from './layout-panel';
import type { LayoutProjection } from './layout-projection';
import { setPreviewPlan } from './shown-plan';

/**
 * "Edit office": the page side of the editor. It opens and closes the editor, feeds the canvas's
 * pointer and keys to the EditorController (src/web/editor/editor.ts, which owns the draft, undo,
 * selection, clipboard, tools and live validation), shows the draft in place of the office while
 * open, and wires the side panel. Save goes through a DocStore; Cancel throws the draft away. The
 * office's people keep working on the saved layout until then.
 */

export interface EditorHost {
  readonly stage: HTMLCanvasElement;
  readonly root: HTMLElement;
  readonly toggle: HTMLButtonElement;
  /** The view's canvas pixel under a pointer position. */
  toCanvas(clientX: number, clientY: number): [number, number];
  /** Between that canvas and floor tiles (ISO_PROJECTION for the iso view). */
  readonly projection: LayoutProjection;
}

const PANEL_ISSUES = (issues: ReturnType<EditorController['issues']>): PanelState['issues'] => issues.map((i) => ({ message: i.message, tiles: i.tiles }));

export class LayoutEditor {
  private open = false;
  readonly editor: EditorController;
  private placing: PieceKind | null = null;
  private ghost: PieceDoc | null = null;
  private room = '';
  private confirmCancel = false;
  private shownDoc: LayoutDoc | null = null;
  private readonly panel: LayoutPanel;

  constructor(private readonly host: EditorHost, private readonly store: DocStore = LEGACY_STORE) {
    this.editor = new EditorController(defaultDoc());
    this.editor.onChange(() => this.open && this.refresh());
    this.panel = new LayoutPanel(host.root, {
      pick: (kind) => this.pick(kind),
      remove: () => this.editor.remove(),
      chairs: (on) => this.setChairs(on),
      room: (name) => ((this.room = this.indoorRooms().find((r) => r.name === name)?.id ?? this.room), this.refresh()),
      floor: (sprite) => this.room && this.editor.run(floorCommand(this.room, sprite)),
      issue: (i) => this.showIssue(i),
      undo: () => this.editor.undo(),
      exportJson: () => void exportDoc(this.editor.doc()).then((r) => this.editor.say(`Export: ${r.toLowerCase()}.`)),
      importFile: (file) => void file.text().then((t) => this.load(importDocText(t))),
      importText: (text) => this.load(importDocText(text)),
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
    this.editor.reset(this.store.load());
    Object.assign(this, { open: true, placing: null, ghost: null, confirmCancel: false, shownDoc: null });
    this.room = this.indoorRooms()[0]?.id ?? '';
    this.host.root.hidden = false;
    this.host.toggle.setAttribute('aria-pressed', 'true');
    this.refresh();
  }

  close(): void {
    this.open = false;
    this.editor.dispose();
    this.host.root.hidden = true;
    this.host.toggle.setAttribute('aria-pressed', 'false');
    this.host.stage.style.cursor = 'default';
    setPreviewPlan(null);
  }

  /** Draw the editor's marks over the office, on the view's canvas. */
  draw(ctx: CanvasRenderingContext2D, now: number): void {
    if (!this.open) return;
    const proj = this.host.projection;
    drawEditorOverlay(ctx, proj, this.editor, this.ghost, now);
    this.editor.activeTool().draw?.(ctx, this.editor, planPolygon(proj, this.editor.transform()));
  }

  private indoorRooms(): LayoutDoc['rooms'] {
    return this.editor.doc().rooms.filter((r) => !r.outdoor);
  }

  private refresh(): void {
    const doc = this.editor.doc();
    if (doc !== this.shownDoc) {
      this.shownDoc = doc;
      setPreviewPlan(docPlan(doc));
      this.confirmCancel = false;
    }
    this.panel.render(this.panelState(doc));
  }

  private panelState(doc: LayoutDoc): PanelState {
    const first = doc.furniture.find((p) => this.editor.selection().pieces.has(p.id));
    const rooms = this.indoorRooms();
    const room = rooms.find((r) => r.id === this.room);
    return {
      placing: this.placing,
      selected: first ? { kind: first.kind, x: first.x, y: first.y, chairs: first.chairs === true } : null,
      rooms: rooms.map((r) => r.name),
      room: room?.name ?? '',
      floor: room?.floor ?? '',
      issues: PANEL_ISSUES(this.editor.issues()),
      canUndo: this.editor.canUndo(),
      dirty: this.editor.dirty(),
      confirmCancel: this.confirmCancel,
      status: this.editor.status(),
    };
  }

  private pick(kind: PieceKind): void {
    this.placing = this.placing === kind ? null : kind;
    this.ghost = null;
    this.editor.deselect();
    this.refresh();
  }

  private setChairs(on: boolean): void {
    const id = [...this.editor.selection().pieces][0];
    if (id !== undefined) this.editor.run(propsCommand(this.editor.doc(), id, { chairs: on }));
  }

  private showIssue(i: number): void {
    const issue = this.editor.issues()[i];
    if (issue?.piece === undefined) return;
    this.placing = null;
    this.editor.select({ pieces: [issue.piece] }, 'replace');
  }

  private newPiece(kind: PieceKind, at: readonly [number, number]): PieceDoc {
    const base = { id: newPieceId(this.editor.doc()), kind, x: 0, y: 0 } as const;
    const [w, h] = pieceSize(base);
    const o = centredOrigin(at, w, h);
    return { ...base, x: Math.max(0, o.x), y: Math.max(0, o.y), ...(PIECES[kind].seats === 'optional' ? { chairs: true } : {}) };
  }

  private pointer(e: PointerEvent): ToolPointer {
    const [px, py] = this.host.toCanvas(e.clientX, e.clientY);
    return toolPointer(this.host.projection, this.editor.doc(), this.editor.transform(), px, py, e);
  }

  private place(e: PointerEvent, kind: PieceKind): void {
    const p = this.newPiece(kind, this.pointer(e).at);
    this.editor.run(addCommand(p));
    this.editor.select({ pieces: [p.id] }, 'replace');
    this.room = roomAt(this.editor.doc(), p) ?? this.room;
    this.ghost = null;
    if (!e.shiftKey) this.placing = null;
    this.editor.say(`${PIECES[kind].label} placed.${e.shiftKey ? '' : ' Pick another piece, or drag this one.'}`);
  }

  private down(e: PointerEvent): void {
    if (this.placing) return this.place(e, this.placing);
    const p = this.pointer(e);
    if (p.piece !== null) this.room = roomAt(this.editor.doc(), p.tile) ?? this.room;
    if (this.editor.pointerDown(p)) this.host.stage.setPointerCapture(e.pointerId);
  }

  private move(e: PointerEvent): void {
    const p = this.pointer(e);
    if (this.placing) {
      this.ghost = this.newPiece(this.placing, p.at);
      return;
    }
    if (!this.editor.pointerMove(p)) this.host.stage.style.cursor = p.piece !== null ? 'grab' : 'default';
  }

  private key(e: KeyboardEvent): boolean {
    if ((e.target as HTMLElement | null)?.closest('input, textarea, select')) return false;
    if (e.key === 'Escape' && this.placing) return Object.assign(this, { placing: null, ghost: null }), this.refresh(), true;
    if (this.editor.keydown(e)) return true;
    if (e.key === 'Escape' || ((e.key === 'e' || e.key === 'E') && !e.ctrlKey && !e.metaKey)) return this.cancel(), true;
    return false;
  }

  private listen(): void {
    const stage = this.host.stage;
    stage.addEventListener('pointerdown', (e) => this.open && e.button === 0 && this.down(e));
    stage.addEventListener('pointermove', (e) => this.open && this.move(e));
    stage.addEventListener('pointerup', (e) => this.open && this.editor.pointerUp(this.pointer(e)));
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
    if (this.editor.dirty() && !this.confirmCancel) {
      this.confirmCancel = true;
      return this.editor.say('You have unsaved changes. Press Cancel again to discard them.');
    }
    this.close();
  }

  private load(r: DocImport): void {
    if (!r.ok) return this.editor.say(r.error);
    this.panel.hidePaste();
    this.editor.load(r.doc);
    this.editor.say('Layout loaded. Save to use it.');
  }

  private async save(): Promise<void> {
    if (hasErrors(this.editor.issues())) {
      this.editor.say('Fix the problems listed above before saving.');
      return this.panel.focusProblems();
    }
    try {
      this.editor.say(await this.store.save(this.editor.doc()));
      this.editor.markSaved();
      this.close();
    } catch (err) {
      this.editor.say(err instanceof Error ? err.message : 'Saving failed.');
    }
  }
}
