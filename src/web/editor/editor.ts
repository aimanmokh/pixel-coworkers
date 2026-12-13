import { copyPieces, type Clip } from '../../core/editor/clipboard';
import { deleteCommand, duplicateCommand, loadCommand, moveCommand, pasteCommand, rotateCommand } from '../../core/editor/commands';
import { addedErrors, LiveCheck, pieceName, type Timers } from '../../core/editor/live-check';
import { EMPTY_SELECTION, pruneSelection, selectAllPieces, selectedPieces, selectIds, type Selection } from '../../core/editor/selection';
import { canRedo, canUndo, execute, MAX_UNDO, newHistory, redo, seal, undo, type Command, type History } from '../../core/layout-doc/history';
import { planTransform, type PlanTransform } from '../../core/layout-doc/orient';
import type { DocId, LayoutDoc, Rotation, Tile } from '../../core/layout-doc/types';
import type { DocIssue } from '../../core/layout-doc/validate';
import type { EditorControls, SelectMode, Tool, ToolId, ToolPointer } from './api';
import { editAction, type EditAction } from './edit-keys';
import { SelectTool } from './select-tool';

/**
 * The editor controller (docs/EDITOR.md, builder 1): the draft and its undo history, the
 * selection, the clipboard, live validation and the tools. It implements EditorApi for the tools
 * and EditorControls for the toolbar, inspector and page. It knows nothing of the DOM beyond
 * KeyboardEvent: layout-editor.ts feeds it pointers (already in the plan frame) and draws.
 */

export interface ControllerOptions {
  readonly timers?: Timers;
  /** Ask the page to draw again (tool overlays changed). */
  readonly redraw?: () => void;
}

const DRAG_PREFIX = 'drag:';

export class EditorController implements EditorControls {
  private h: History<LayoutDoc>;
  private saved: LayoutDoc;
  private sel: Selection = EMPTY_SELECTION;
  private clip: Clip | null = null;
  private message = '';
  /** The undo history reached its cap, so its oldest steps were dropped. */
  private historyFull = false;
  private readonly live: LiveCheck;
  private readonly tools = new Map<ToolId, Tool>();
  private active: Tool;
  private readonly listeners = new Set<() => void>();
  private cached: { doc: LayoutDoc; t: PlanTransform } | null = null;
  readonly snap = { walls: true, pieces: false };

  constructor(doc: LayoutDoc, private readonly opts: ControllerOptions = {}) {
    this.h = newHistory(doc);
    this.saved = doc;
    this.live = new LiveCheck(() => this.emit(), opts.timers);
    this.active = new SelectTool();
    this.tools.set('select', this.active);
    this.live.now(doc);
  }

  doc(): LayoutDoc {
    return this.h.doc;
  }

  run(cmd: Command<LayoutDoc>): void {
    const before = this.h;
    this.h = execute(this.h, cmd);
    if (this.h === before) return;
    if (this.h.undo.length >= MAX_UNDO) this.historyFull = true;
    this.afterEdit(cmd.mergeKey);
  }

  seal(): void {
    this.h = seal(this.h);
    this.live.schedule(this.h.doc);
    this.emit();
  }

  selection(): Selection {
    return this.sel;
  }

  select(ids: { readonly pieces?: readonly DocId[]; readonly rooms?: readonly DocId[] }, mode: SelectMode): void {
    const next = selectIds(this.sel, ids, mode);
    if (next === this.sel) return;
    this.sel = next;
    // A new selection ends a run of nudges: the next arrow press is its own undo step
    this.h = seal(this.h);
    this.emit();
  }

  issues(): readonly DocIssue[] {
    return this.live.issues();
  }

  transform(): PlanTransform {
    const doc = this.h.doc;
    const c = this.cached;
    if (c && c.doc.footprint === doc.footprint && c.doc.orientation === doc.orientation) return c.t;
    const t = planTransform(doc.footprint, doc.orientation);
    this.cached = { doc, t };
    return t;
  }

  say(message: string): void {
    this.message = message;
    this.emit();
  }

  status(): string {
    return this.message;
  }

  redraw(): void {
    this.opts.redraw?.();
  }

  undo(): void {
    if (!canUndo(this.h) && this.historyFull) return this.say(`Nothing more to undo: only the last ${MAX_UNDO} steps are kept.`);
    this.step(undo(this.h), this.undoLabel(), 'Undid');
  }

  redo(): void {
    this.step(redo(this.h), this.redoLabel(), 'Redid');
  }

  canUndo(): boolean {
    return canUndo(this.h);
  }

  canRedo(): boolean {
    return canRedo(this.h);
  }

  undoLabel(): string | null {
    return this.h.undo.at(-1)?.label ?? null;
  }

  redoLabel(): string | null {
    return this.h.redo.at(-1)?.label ?? null;
  }

  copy(): void {
    const ids = this.selectedIds();
    const clip = copyPieces(this.h.doc, ids);
    if (!clip) return this.say('Select something to copy.');
    this.clip = clip;
    this.say(clip.pieces.length === 1 ? `Copied ${pieceName(this.h.doc, clip.pieces[0]!.id)}.` : `Copied ${clip.pieces.length} pieces.`);
  }

  cut(): void {
    const ids = this.selectedIds();
    const clip = copyPieces(this.h.doc, ids);
    if (!clip) return this.say('Select something to cut.');
    this.clip = clip;
    this.run({ ...deleteCommand(this.h.doc, clip.pieces.map((p) => p.id)), label: `Cut ${clip.pieces.length === 1 ? 'piece' : `${clip.pieces.length} pieces`}` });
  }

  paste(at: Tile | null = null): void {
    if (!this.clip) return this.say('Nothing to paste yet: copy something first (Ctrl+C).');
    const made = pasteCommand(this.h.doc, this.clip, at);
    this.clip = made.next;
    this.run(made.cmd);
    this.select({ pieces: made.ids }, 'replace');
  }

  duplicate(): void {
    const ids = this.selectedIds();
    if (ids.length === 0) return this.say('Select something to duplicate.');
    const before = this.h.doc;
    const made = duplicateCommand(before, ids);
    this.run(made.cmd);
    this.select({ pieces: made.ids }, 'replace');
    // duplicate-spot.ts searched the whole building: say so rather than leave a silent red copy
    if (addedErrors(before, this.h.doc).length > 0) this.say('No free spot in the office fits the copy, so it stands beside the original: move it somewhere free.');
  }

  remove(): void {
    const ids = this.selectedIds();
    if (ids.length === 0) return;
    this.run(deleteCommand(this.h.doc, ids));
  }

  rotate(by: Exclude<Rotation, 0>): void {
    const ids = this.selectedIds();
    if (ids.length === 0) return this.say('Select something to rotate.');
    const before = this.h;
    this.run(rotateCommand(this.h.doc, ids, by));
    if (this.h === before) this.say(ids.length === 1 ? 'This piece does not turn.' : 'These pieces do not turn.');
  }

  nudge(dx: number, dy: number): void {
    const ids = this.selectedIds();
    if (ids.length > 0) this.run(moveCommand(this.h.doc, ids, dx, dy, `nudge:${ids.join(',')}`));
  }

  selectAll(): void {
    this.sel = selectAllPieces(this.h.doc);
    this.emit();
  }

  deselect(): void {
    this.select({}, 'replace');
  }

  register(tool: Tool): void {
    this.tools.set(tool.id, tool);
  }

  setTool(id: ToolId): void {
    const next = this.tools.get(id);
    if (!next) return this.say('That tool is not available yet.');
    if (next === this.active) return;
    this.active.deactivate?.(this);
    this.active = next;
    next.activate?.(this);
    this.emit();
  }

  tool(): ToolId {
    return this.active.id;
  }

  activeTool(): Tool {
    return this.active;
  }

  pieceName(id: DocId): string {
    return pieceName(this.h.doc, id);
  }

  issuesOf(id: DocId): readonly DocIssue[] {
    return this.live.issues().filter((i) => i.piece === id);
  }

  load(doc: LayoutDoc, label = 'Load layout'): void {
    this.run(loadCommand(doc, label));
    this.live.now(this.h.doc);
  }

  reset(doc: LayoutDoc): void {
    this.h = newHistory(doc);
    this.historyFull = false;
    this.saved = doc;
    this.sel = EMPTY_SELECTION;
    this.clip = null;
    this.message = '';
    this.live.now(doc);
  }

  markSaved(): void {
    this.saved = this.h.doc;
    this.emit();
  }

  dirty(): boolean {
    return this.h.doc !== this.saved && JSON.stringify(this.h.doc) !== JSON.stringify(this.saved);
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  pointerDown(p: ToolPointer): boolean {
    return this.active.down?.(p, this) ?? false;
  }

  pointerMove(p: ToolPointer): boolean {
    return this.active.move?.(p, this) ?? false;
  }

  pointerUp(p: ToolPointer): boolean {
    return this.active.up?.(p, this) ?? false;
  }

  keydown(e: KeyboardEvent): boolean {
    if (this.active.keydown?.(e, this)) return true;
    const action = editAction(e);
    return action ? this.perform(action) : false;
  }

  /** Stop pending work (the debounced check) when the editor closes. */
  dispose(): void {
    this.live.cancel();
  }

  private perform(a: EditAction): boolean {
    if (a.kind === 'nudge') return this.nudgeOnScreen(a.dx, a.dy);
    if (a.kind === 'rotate') return this.rotate(a.by), true;
    if (a.kind === 'escape') return this.escape();
    const simple: Record<Exclude<EditAction['kind'], 'nudge' | 'rotate' | 'escape'>, () => void> = {
      undo: () => this.undo(), redo: () => this.redo(), copy: () => this.copy(), cut: () => this.cut(), paste: () => this.paste(),
      duplicate: () => this.duplicate(), remove: () => this.remove(), selectAll: () => this.selectAll(),
    };
    simple[a.kind]();
    return true;
  }

  /** Arrows move what is selected the way it looks on screen (world axes), whatever the building's turn. */
  private nudgeOnScreen(dx: number, dy: number): boolean {
    if (this.sel.pieces.size === 0) return false;
    const t = this.transform();
    const o = t.toPlan({ x: 0, y: 0 });
    const d = t.toPlan({ x: dx, y: dy });
    this.nudge(d.x - o.x, d.y - o.y);
    return true;
  }

  /** Esc: deselect; false when nothing was selected (the page may then close the editor). */
  private escape(): boolean {
    if (this.sel.pieces.size === 0 && this.sel.rooms.size === 0) return false;
    this.deselect();
    return true;
  }

  private selectedIds(): DocId[] {
    return selectedPieces(this.sel, this.h.doc);
  }

  private step(next: History<LayoutDoc>, label: string | null, verb: string): void {
    if (next === this.h) return;
    this.h = next;
    this.sel = pruneSelection(this.sel, next.doc);
    this.message = label ? `${verb}: ${label.charAt(0).toLowerCase()}${label.slice(1)}.` : '';
    this.live.schedule(next.doc);
    this.emit();
  }

  private afterEdit(mergeKey: string | undefined): void {
    this.sel = pruneSelection(this.sel, this.h.doc);
    // The status line was about the edit before this one
    this.message = '';
    if (mergeKey?.startsWith(DRAG_PREFIX)) this.live.dragging(this.h.doc, mergeKey.slice(DRAG_PREFIX.length).split(','));
    else this.live.schedule(this.h.doc);
    this.emit();
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }
}
