import { defaultDoc } from '../../core/layout-doc/default-doc';
import { parseDoc } from '../../core/layout-doc/parse';
import { projectKey } from '../../core/layout-doc/project-key';
import { EditorController } from '../editor/editor';
import { createBuildingTools } from '../editor/tools/building-tools';
import type { LayoutProjection } from '../layout-projection';
import { layoutsClient } from '../layouts-client';
import type { LiveOffice as Office } from '../office-reset';
import { browserStorage, draftStore, prefStore } from './drafts';
import { createEditorPage } from './editor-page';
import { EditorUi } from './editor-ui';
import type { ProjectSource } from './host';
import { LayoutSession } from './layout-session';
import type { ProjectRef } from './manager-state';
import { STUB_CATALOG } from './stub/stub-catalog';
import { stubLiveOffice } from './stub/stub-live';
import './editor-ui.css';

/**
 * "Edit office" as main.ts sees it: open and close, draw the editor's marks over the office, and
 * hear about the connection and saved layouts. It puts together builder 1's controller, builder 2's
 * building tools, the page side, the per-project layout session and the chrome. Two parts are
 * still stubs until their branches merge: the furniture catalog (builder 3) and the live office
 * and project keys (builder 5); this is the only file that picks them.
 */

export interface OfficeEditorDeps {
  readonly stage: HTMLCanvasElement;
  readonly root: HTMLElement;
  readonly toggle: HTMLButtonElement;
  toCanvas(clientX: number, clientY: number): [number, number];
  readonly projection: LayoutProjection;
  /** The live office (read when a layout is applied). */
  office(): Office;
  /** Project names of the lead sessions, the most recently started first. */
  sessionProjects(): readonly string[];
}

export interface OfficeEditor {
  isOpen(): boolean;
  show(): void;
  draw(ctx: CanvasRenderingContext2D, now: number): void;
  /** The page (re)connected: put the active project's layout live. */
  connected(): void;
  /** A saved layout changed on the server (another view, or this one). */
  onLayout(key: string, doc: unknown): void;
}

/** STUB (builder 4) for builder 5's project keys from the server (hello.project, session projectKey). */
function stubProjects(names: () => readonly string[]): ProjectSource {
  const ignoreCase = /Mac|Win/.test(navigator.platform);
  const ref = (name: string): ProjectRef => ({ key: projectKey({ name }, ignoreCase), name });
  return { workspace: () => null, recent: () => [...new Set(names())].map(ref) };
}

export function createOfficeEditor(deps: OfficeEditorDeps): OfficeEditor {
  let ui: EditorUi | null = null;
  const api = new EditorController(defaultDoc());
  const building = createBuildingTools();
  for (const tool of Object.values(building)) api.register(tool);
  const page = createEditorPage(api, { stage: deps.stage, toCanvas: deps.toCanvas, projection: deps.projection, isOpen: () => ui?.isOpen() ?? false });
  const host = { api, page, building, catalog: STUB_CATALOG, live: stubLiveOffice(deps.office), projects: stubProjects(deps.sessionProjects), layouts: layoutsClient() };
  const storage = browserStorage();
  const prefs = prefStore(storage);
  const session = new LayoutSession(host, draftStore(storage), prefs, () => undefined);
  const editor = new EditorUi({ root: deps.root, toggle: deps.toggle, host, session, prefs });
  ui = editor;
  return {
    isOpen: () => editor.isOpen(),
    show: () => void editor.show(),
    draw: (ctx, now) => editor.isOpen() && page.draw(ctx, now),
    connected: () => void session.startup(),
    onLayout: (key, doc) => session.onBroadcast(key, doc === null ? null : parseDoc(doc), editor.isOpen()),
  };
}
