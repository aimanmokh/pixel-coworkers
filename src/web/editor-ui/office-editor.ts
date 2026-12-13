import { defaultDoc } from '../../core/layout-doc/default-doc';
import { parseDoc } from '../../core/layout-doc/parse';
import { projectKey } from '../../core/layout-doc/project-key';
import type { LayoutProjection } from '../layout-projection';
import { layoutsClient } from '../layouts-client';
import type { LiveOffice as Office } from '../office-reset';
import { browserStorage, draftStore, prefStore } from './drafts';
import { EditorUi } from './editor-ui';
import type { EditorHost, ProjectSource } from './host';
import { LayoutSession } from './layout-session';
import type { ProjectRef } from './manager-state';
import { STUB_CATALOG } from './stub/stub-catalog';
import { createStubCore } from './stub/stub-core';
import { stubLiveOffice } from './stub/stub-live';
import { createStubView } from './stub/stub-view';
import './editor-ui.css';

/**
 * The office editor as main.ts sees it: open and close, draw its marks over the office, and hear
 * about the connection and saved layouts. This is the one place that picks the implementations
 * behind the chrome: today the stubs (./stub), at merge builder 1's editor core and pointer
 * pipeline, builder 3's catalog and builder 5's applyDoc and project keys.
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
  const core = createStubCore(defaultDoc(), () => undefined);
  const view = createStubView(core, { stage: deps.stage, toCanvas: deps.toCanvas, projection: deps.projection, isOpen: () => ui?.isOpen() ?? false });
  const host: EditorHost = {
    api: core.api, tools: view.tools, history: core.history, clipboard: core.clipboard, ops: core.ops, catalog: STUB_CATALOG,
    live: stubLiveOffice(deps.office), view: view.view, projects: stubProjects(deps.sessionProjects), layouts: layoutsClient(),
  };
  const storage = browserStorage();
  const prefs = prefStore(storage);
  const session = new LayoutSession(host, draftStore(storage), prefs, () => undefined);
  ui = new EditorUi({ root: deps.root, toggle: deps.toggle, host, session, prefs });
  const editor = ui;
  return {
    isOpen: () => editor.isOpen(),
    show: () => void editor.show(),
    draw: (ctx, now) => editor.isOpen() && view.draw(ctx, now),
    connected: () => void session.startup(),
    onLayout: (key, doc) => session.onBroadcast(key, doc === null ? null : parseDoc(doc), editor.isOpen()),
  };
}
