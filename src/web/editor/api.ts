import type { Command } from '../../core/layout-doc/history';
import type { PlanTransform } from '../../core/layout-doc/orient';
import type { DocIssue } from '../../core/layout-doc/validate';
import type { DocId, LayoutDoc } from '../../core/layout-doc/types';
import type { Tile } from '../../core/path';

/**
 * The contract between the editor core (builder 1) and the tools and panels (builders 2-4), see
 * docs/EDITOR.md, "Shared interfaces". Types only: builder 1 implements EditorApi in
 * src/web/editor/editor.ts; every tool and panel receives it and never reaches round it.
 */

export type SelectMode = 'replace' | 'add' | 'toggle' | 'remove';

/** What can be selected: pieces and rooms by id. Walls, doorways and windows are edited by their tools, not selected. */
export interface Selection {
  readonly pieces: ReadonlySet<DocId>;
  readonly rooms: ReadonlySet<DocId>;
}

export interface EditorApi {
  /** The draft being edited (immutable; replaced on every command). */
  doc(): LayoutDoc;
  /** Run an edit through undo/redo. Drags pass a mergeKey and call seal() on pointer up. */
  run(cmd: Command<LayoutDoc>): void;
  seal(): void;
  selection(): Selection;
  select(ids: { readonly pieces?: readonly DocId[]; readonly rooms?: readonly DocId[] }, mode: SelectMode): void;
  /** Live validation of the current draft (debounced by the core; plan-frame tiles). */
  issues(): readonly DocIssue[];
  /** Between the draft's plan frame and the world frame the canvas shows. */
  transform(): PlanTransform;
  /** Snap settings the tools honour (grid snap is always whole tiles; this adds edge and wall snapping). */
  readonly snap: { readonly walls: boolean; readonly pieces: boolean };
  /** A short status line message (e.g. why a drop was refused). */
  say(message: string): void;
  /** Ask for a redraw after tool state (a ghost, a rubber band) changed. */
  redraw(): void;
}

/** A pointer event already turned into tiles. */
export interface ToolPointer {
  /** The tile under the pointer, in the PLAN frame. */
  readonly tile: Tile;
  /** The same, fractional (for edges: which side of a tile the pointer is nearest). */
  readonly at: readonly [x: number, y: number];
  /** The piece picked under the pointer (tall sprites reach above their tiles), if any. */
  readonly piece: DocId | null;
  readonly button: number;
  readonly shift: boolean;
  readonly alt: boolean;
  /** Ctrl, or Cmd on a Mac. */
  readonly mod: boolean;
}

export type ToolId = 'select' | 'footprint' | 'room' | 'wall' | 'door' | 'window' | 'floor' | 'furniture' | 'entrance' | 'pan';

/** One editing tool. Handlers return true when they used the event (so the camera does not pan). */
export interface Tool {
  readonly id: ToolId;
  readonly label: string;
  /** Single-key shortcut shown in the toolbar (see docs/EDITOR.md, "Keyboard"). */
  readonly shortcut: string;
  activate?(api: EditorApi): void;
  deactivate?(api: EditorApi): void;
  down?(p: ToolPointer, api: EditorApi): boolean;
  move?(p: ToolPointer, api: EditorApi): boolean;
  up?(p: ToolPointer, api: EditorApi): boolean;
  keydown?(e: KeyboardEvent, api: EditorApi): boolean;
  /** Overlay drawing in world canvas pixels; `poly` outlines a plan-frame tile block on the canvas. */
  draw?(ctx: CanvasRenderingContext2D, api: EditorApi, poly: (x: number, y: number, w: number, h: number) => [number, number][]): void;
}

/**
 * Everything the toolbar, inspector, panels and the page drive, on top of EditorApi (builder 1
 * implements it as EditorController in src/web/editor/editor.ts). Additive to the contract above.
 */
export interface EditorControls extends EditorApi {
  /** The last `say` message. */
  status(): string;
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  /** "Move desk", for the Undo and Redo tooltips; null when there is nothing to undo or redo. */
  undoLabel(): string | null;
  redoLabel(): string | null;
  copy(): void;
  cut(): void;
  /** Paste the clipboard centred on a plan tile, or one tile on from the last paste. */
  paste(at?: Tile | null): void;
  /** Ctrl+D: copies one tile down and right, selected. */
  duplicate(): void;
  /** Delete the selected pieces. */
  remove(): void;
  /** Turn the selected pieces clockwise by 90 (right) or 270 (left) about their middle. */
  rotate(by: 90 | 180 | 270): void;
  nudge(dx: number, dy: number): void;
  selectAll(): void;
  deselect(): void;
  /** Tools: the select tool is built in; builders 2 and 3 register theirs. */
  register(tool: Tool): void;
  setTool(id: ToolId): void;
  tool(): ToolId;
  /** A piece's plain-language name ("Desk 3 in Engineering"): what the inspector and issues call it. */
  pieceName(id: DocId): string;
  issuesOf(id: DocId): readonly DocIssue[];
  /** Replace the draft as one undo step (import, new from template). */
  load(doc: LayoutDoc, label?: string): void;
  /** Start a new editing session on a document: empty history, nothing selected, not dirty. */
  reset(doc: LayoutDoc): void;
  /** The draft now matches what is saved. */
  markSaved(): void;
  dirty(): boolean;
  /** Called after anything changes (document, selection, issues, tool, status). Returns an unsubscribe. */
  onChange(fn: () => void): () => void;
  pointerDown(p: ToolPointer): boolean;
  pointerMove(p: ToolPointer): boolean;
  pointerUp(p: ToolPointer): boolean;
  /** The active tool first, then the editing keys (docs/EDITOR.md, "Keyboard"). */
  keydown(e: KeyboardEvent): boolean;
}
