import type { Command } from '../../core/layout-doc/history';
import type { DocId, LayoutDoc, Rotation, RoomType } from '../../core/layout-doc/types';
import type { Tile } from '../../core/path';
import type { PieceKind } from '../../core/pieces';
import type { EditorApi, ToolId } from '../editor/api';
import type { LayoutsClient } from '../layouts-client';
import type { ProjectRef } from './manager-state';

/**
 * Everything the editor chrome (builder 4) needs from the rest of the editor, beyond EditorApi.
 * EditorApi is the contract for tools; the chrome also needs the tool registry, undo and redo,
 * the clipboard, a few document commands for the inspector, the furniture catalog, the live office
 * (test mode) and the camera. Each part names its owner: until their branches merge, the stubs in
 * ./stub implement them (docs/EDITOR.md, section 9), and office-editor.ts is the only file that
 * chooses which implementation is used.
 */

/**
 * Catalog cards are dragged out with this data type holding the piece kind; the stage (builder 1's
 * pointer pipeline) accepts the drop and places the piece on the tile under the pointer.
 */
export const PIECE_MIME = 'application/x-bullpen-piece';

/** Builder 1: the tool registry and the pointer pipeline. */
export interface ToolBelt {
  active(): ToolId;
  use(id: ToolId): void;
  /** Arm the furniture tool with a kind (a catalog click). */
  arm(kind: PieceKind): void;
  armed(): PieceKind | null;
  /** The plan tile under the pointer, or null when the pointer is off the canvas. */
  cursor(): Tile | null;
  /** The latest api.say() message and when it was said. */
  message(): { readonly text: string; readonly at: number } | null;
}

/** Builder 1: undo and redo over the draft (EditorApi.run feeds it). */
export interface EditHistory {
  undo(): void;
  redo(): void;
  undoLabel(): string | null;
  redoLabel(): string | null;
  /** Start a fresh editing session on a document (switching project): no undo across it. */
  reset(doc: LayoutDoc): void;
}

/** Builder 1: clipboard and selection-wide commands (fresh ids for copies). */
export interface Clipboard {
  copy(): void;
  paste(): void;
  duplicate(): void;
  selectAll(): void;
  deleteSelection(): void;
  rotateSelection(by: Rotation): void;
  nudgeSelection(dx: number, dy: number): void;
}

export interface PiecePatch {
  readonly w?: number;
  readonly h?: number;
  readonly chairs?: boolean;
}

export interface RoomPatch {
  readonly name?: string;
  readonly type?: RoomType;
  readonly floor?: string;
}

/** Builders 1 and 2: the document commands the inspector runs. */
export interface DocOps {
  setPiece(id: DocId, patch: PiecePatch): Command<LayoutDoc>;
  setRoom(id: DocId, patch: RoomPatch): Command<LayoutDoc>;
  deleteRoom(id: DocId): Command<LayoutDoc>;
  /** Turn the building on its site, moving the entrance onto the new street side (builder 2). */
  setOrientation(orientation: Rotation): Command<LayoutDoc>;
}

export interface CatalogCategory {
  readonly id: string;
  readonly label: string;
}

export interface CatalogEntry {
  readonly kind: PieceKind;
  readonly label: string;
  readonly category: string;
  readonly sprite: string;
  readonly tags: readonly string[];
  /** What it is for, one line (stations name what the agents use it for). */
  readonly hint: string;
}

/** Builder 3: the furniture catalog (src/core/catalog.ts). */
export interface Catalog {
  readonly categories: readonly CatalogCategory[];
  search(query: string, category: string | null): readonly CatalogEntry[];
  entry(kind: PieceKind): CatalogEntry;
}

/** Builder 5: the live office (applyDoc through office-reset). */
export interface LiveOffice {
  /** The saved layout in use (on load, after a save, a broadcast): applied and remembered. */
  apply(doc: LayoutDoc | null): void;
  /** Test mode: everyone re-seated in the draft at once. */
  tryDraft(doc: LayoutDoc): void;
  /** Leave test mode: the remembered saved layout again. */
  restore(): void;
}

/** The view: builder 1 (camera, overlay) and the page's own sessions. */
export interface EditorView {
  /** Bring these plan tiles into view (an issue clicked). */
  focusTiles(tiles: readonly Tile[]): void;
  /** Show the draft in place of the office while editing, or the office again (null). */
  preview(doc: LayoutDoc | null): void;
}

/** Builder 5: which projects the page knows of. */
export interface ProjectSource {
  workspace(): ProjectRef | null;
  /** Projects of lead sessions, the most recently started first. */
  recent(): readonly ProjectRef[];
}

export interface EditorHost {
  readonly api: EditorApi;
  readonly tools: ToolBelt;
  readonly history: EditHistory;
  readonly clipboard: Clipboard;
  readonly ops: DocOps;
  readonly catalog: Catalog;
  readonly live: LiveOffice;
  readonly view: EditorView;
  readonly projects: ProjectSource;
  readonly layouts: LayoutsClient;
}
