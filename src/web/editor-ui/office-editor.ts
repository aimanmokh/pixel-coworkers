import { defaultDoc } from '../../core/layout-doc/default-doc';
import { parseDoc } from '../../core/layout-doc/parse';
import { EditorController } from '../editor/editor';
import { createBuildingTools } from '../editor/tools/building-tools';
import { FurnitureTool } from '../editor/tools/furniture';
import type { LayoutProjection } from '../layout-projection';
import { liveLayouts } from '../layout-live-wire';
import { layoutsClient } from '../layouts-client';
import { FURNITURE_CATALOG } from './catalog-source';
import { browserStorage, draftStore, prefStore, type PrefStore } from './drafts';
import { createEditorPage, type Page } from './editor-page';
import { EditorUi } from './editor-ui';
import { LayoutSession } from './layout-session';
import { DraftShape, liveOffice, liveProjects } from './live-office';
import { wireWelcome } from '../welcome/welcome-wire';
import './editor-ui.css';

/**
 * "Edit office" as main.ts sees it: open and close, draw the editor's marks over the office, and
 * hear about the connection and saved layouts. It puts together builder 1's controller, builder 2's
 * building tools, builder 3's furniture tool and catalog, the page side, the per-project layout
 * session, the chrome, and builder 5's live layouts (LayoutLive: the saved office, the draft while
 * editing and trying it, and the projects the page knows of).
 */

export interface OfficeEditorDeps {
  readonly stage: HTMLCanvasElement;
  readonly root: HTMLElement;
  readonly toggle: HTMLButtonElement;
  toCanvas(clientX: number, clientY: number): [number, number];
  readonly projection: LayoutProjection;
}

export interface OfficeEditor {
  isOpen(): boolean;
  show(): void;
  draw(ctx: CanvasRenderingContext2D, now: number): void;
  /** The page (re)connected: put the active project's layout live (once LayoutLive has seen the hello). */
  connected(): void;
  /** A saved layout changed on the server (another view, or this one). */
  onLayout(key: string, doc: unknown): void;
}

/** The pin is shared with LayoutLive, so the office shown and the office edited agree. */
function sharedPin(prefs: PrefStore): PrefStore {
  return { ...prefs, pin: (project) => (prefs.pin(project), void liveLayouts()?.pin(project?.key ?? null)) };
}

/** The page's preview also follows the draft's building shape live, and lets go of it on close. */
function followShape(page: Page, shape: DraftShape): Page {
  return { ...page, preview: (doc) => (page.preview(doc), doc ? shape.follow(doc) : shape.stop()) };
}

export function createOfficeEditor(deps: OfficeEditorDeps): OfficeEditor {
  let ui: EditorUi | null = null;
  const api = new EditorController(defaultDoc());
  const building = createBuildingTools();
  for (const tool of Object.values(building)) api.register(tool);
  const furniture = new FurnitureTool(api);
  api.register(furniture);
  const live = liveOffice(liveLayouts);
  const shape = new DraftShape(live);
  const basePage = createEditorPage(api, { stage: deps.stage, toCanvas: deps.toCanvas, projection: deps.projection, furniture, isOpen: () => ui?.isOpen() ?? false });
  const page = followShape(basePage, shape);
  const testLive = { ...live, tryDraft: (doc: Parameters<typeof live.tryDraft>[0]) => (shape.cancel(), live.tryDraft(doc)) };
  const host = { api, page, building, furniture, catalog: FURNITURE_CATALOG, live: testLive, projects: liveProjects(liveLayouts), layouts: layoutsClient() };
  const storage = browserStorage();
  const prefs = sharedPin(prefStore(storage));
  const session = new LayoutSession(host, draftStore(storage), prefs, () => undefined);
  // first, so its key listener runs before the editor's and Walk as Boss's
  const welcome = wireWelcome({ layouts: host.layouts, closeEditor: () => ui?.close(), editBlank: () => void ui?.show().then(() => session.newFrom('blank')) });
  const editor = new EditorUi({ root: deps.root, toggle: deps.toggle, host, session, prefs });
  ui = editor;
  return {
    isOpen: () => editor.isOpen(),
    show: () => void editor.show(),
    draw: (ctx, now) => editor.isOpen() && page.draw(ctx, now),
    connected: () => queueMicrotask(() => (void session.startup(), welcome.connected())),
    onLayout: (key, doc) => session.onBroadcast(key, doc === null ? null : parseDoc(doc), editor.isOpen()),
  };
}
