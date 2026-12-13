import type { LayoutDoc } from '../../core/layout-doc/types';
import type { Tile } from '../../core/path';
import type { CatalogSize } from '../../core/catalog';
import type { PieceKind } from '../../core/pieces';
import type { EditorControls } from '../editor/api';
import type { BuildingTools } from '../editor/tools/building-tools';
import type { ArmOptions, FurnitureTool } from '../editor/tools/furniture';
import type { LayoutsClient } from '../layouts-client';
import type { ProjectRef } from './manager-state';

/**
 * Everything the editor chrome (builder 4) works with. The draft, undo, selection, clipboard,
 * tools and live validation are builder 1's EditorControls; builder 2's building tools carry the
 * tool options the inspector shows; builder 3's furniture tool places pieces. The rest is named
 * here with its owner: the page side (editor-page.ts), the furniture catalog (builder 3's
 * core/catalog.ts, catalog-source.ts), the live office (builder 5's LayoutLive, live-office.ts) and
 * the projects the page knows of (builder 5's hello.project and session project keys).
 */

/**
 * Catalog cards are dragged out with this data type holding the piece kind; the stage accepts
 * the drop and places the piece on the tile under the pointer.
 */
export const PIECE_MIME = 'application/x-bullpen-piece';

/** The editor on the page: placing from the catalog, the pointer tile, the camera and the preview. */
export interface EditorPage {
  /** Arm the furniture tool with a kind (a catalog click or drag), or stop placing (null). */
  arm(kind: PieceKind | null, opts?: ArmOptions): void;
  armed(): PieceKind | null;
  /** The plan tile under the pointer, or null when the pointer is off the canvas. */
  cursor(): Tile | null;
  /** Bring these plan tiles into view and make them pulse (an issue clicked). */
  focusTiles(tiles: readonly Tile[]): void;
  /** Show the draft in place of the office while editing, or the office again (null). */
  preview(doc: LayoutDoc | null): void;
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
  /** The default size first. */
  readonly sizes: readonly CatalogSize[];
  /** Whether R / Shift+R turn it. */
  readonly rotates: boolean;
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

/** Builder 5: which projects the page knows of. */
export interface ProjectSource {
  workspace(): ProjectRef | null;
  /** Projects of lead sessions, the most recently started first. */
  recent(): readonly ProjectRef[];
  /** The key of the office the page shows, if known: the editor opens that one among the recent projects. */
  shown?(): string | null;
}

export interface EditorHost {
  readonly api: EditorControls;
  readonly page: EditorPage;
  readonly building: BuildingTools;
  readonly furniture: FurnitureTool;
  readonly catalog: Catalog;
  readonly live: LiveOffice;
  readonly projects: ProjectSource;
  readonly layouts: LayoutsClient;
}
