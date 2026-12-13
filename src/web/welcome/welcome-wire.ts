import type { LayoutDoc } from '../../core/layout-doc/types';
import { templateById, type TemplateId } from '../../core/templates';
import { connectEditor, type Editor } from '../editor';
import { liveLayouts } from '../layout-live-wire';
import type { LayoutsClient } from '../layouts-client';
import { previewGate } from './welcome-preview';
import { WelcomeDialog } from './welcome-ui';
import { applyChoice, hasSavedLayout, injectedMemory, previewTarget, seenStore, shouldShowWelcome, welcomeMessage, welcomeSteps, welcomeSuppressed, type ChoiceResult, type SeenStore } from './welcome-state';

/**
 * Puts the first-run welcome on the page: once, at the first connection, when it is due (see
 * shouldShowWelcome) and the URL has no ?welcome=0 (the store-media capture scripts add it). The
 * extension's "Pixel Coworkers: Show Welcome" reopens it, and closes it here when another office page
 * closed its own. While it is open it takes every keydown first (registered before Walk as Boss and
 * the editor wire theirs), so B, E, WASD never reach the office.
 */

export interface WelcomeDeps {
  readonly layouts: LayoutsClient;
  /** Close the office editor (and its tour) so the two never show together. */
  closeEditor(): void;
  /** Open the office editor on a Blank draft. */
  editBlank(): void;
}

export interface Welcome {
  /** The page (re)connected: show the welcome if it is due. */
  connected(): void;
  /** Open it now, whatever was seen (the command). */
  show(): Promise<void>;
  isOpen(): boolean;
}

const PREVIEW_MS = 300;
const EXISTS = 'You already have a saved office, so it was kept. Change it in the office editor.';

function pageSeenStore(editor: Editor | null): SeenStore {
  let storage: Storage | null = null;
  try {
    storage = globalThis.localStorage ?? null;
  } catch {
    storage = null;
  }
  const tell = editor ? (dontShow: boolean) => editor({ type: dontShow ? 'welcomeSeen' : 'welcomeAgain' }) : undefined;
  return seenStore(storage, { injected: injectedMemory(window.__BULLPEN__), tell });
}

/** The live office behind the dialog: a template as a draft, or the saved office again. */
const officePreview = previewGate({
  show: (id) => {
    const live = liveLayouts();
    live?.show(templateById(id)!.doc(), 'draft', live.activeKey());
  },
  restore: () => void liveLayouts()?.refresh(),
}, PREVIEW_MS);

/** What the welcome saved itself: changing your mind may replace or remove only this. */
interface Mine {
  doc: LayoutDoc | null;
  id: TemplateId | null;
}

function remembered(mine: Mine, id: TemplateId, r: ChoiceResult): void {
  if (r.kind === 'saved') Object.assign(mine, { doc: r.doc, id });
  if (r.kind === 'cleared' || (r.kind === 'edit' && r.cleared)) Object.assign(mine, { doc: null, id: null });
}

export function wireWelcome(deps: WelcomeDeps): Welcome {
  const editor = connectEditor();
  const seen = pageSeenStore(editor);
  const mine: Mine = { doc: null, id: null };
  let dialog: WelcomeDialog | null = null;
  let checked = false;

  async function choose(id: TemplateId): Promise<string | null> {
    if (id === mine.id) return null;
    const r = await applyChoice(id, deps.layouts, mine.doc);
    if (r.kind === 'error') return r.message;
    if (r.kind === 'exists') return EXISTS;
    remembered(mine, id, r);
    if (r.kind === 'saved' || r.kind === 'cleared' || (r.kind === 'edit' && r.cleared)) {
      officePreview.settle();
      await liveLayouts()?.refresh();
    }
    return null;
  }

  const preview = (id: TemplateId | null): void => officePreview.want(id === mine.id ? null : previewTarget(id, mine.doc !== null));

  function closed(o: { readonly remember: boolean; readonly blank: boolean }): void {
    dialog = null;
    seen.remember(o.remember);
    if (o.blank) deps.editBlank();
  }

  let opening = false;
  async function show(): Promise<void> {
    if (dialog || opening) return;
    opening = true;
    deps.closeEditor();
    const saved = await hasSavedLayout(deps.layouts);
    opening = false;
    Object.assign(mine, { doc: null, id: null });
    dialog = new WelcomeDialog({ steps: welcomeSteps(saved), choose, preview, closed });
  }

  listen(() => dialog, show, () => (dialog?.close(true), (dialog = null)), editor !== null);
  const asked = window.__BULLPEN__?.showWelcome === true;
  return {
    connected: () => {
      if (checked) return;
      checked = true;
      if (asked) return void show();
      if (welcomeSuppressed(location.search) || seen.memory() === 'seen') return;
      void hasSavedLayout(deps.layouts).then((saved) => (shouldShowWelcome({ suppressed: false, memory: seen.memory(), saved }) ? show() : undefined));
    },
    show,
    isOpen: () => dialog !== null,
  };
}

/** Keys go to the open dialog only; in an editor view, the extension can open it or close it quietly. */
function listen(current: () => WelcomeDialog | null, show: () => Promise<void>, dismiss: () => void, inEditor: boolean): void {
  window.addEventListener('keydown', (e) => {
    const d = current();
    if (!d) return;
    d.key(e);
    e.stopImmediatePropagation();
  }, { capture: true });
  if (!inEditor) return;
  window.addEventListener('message', (e: MessageEvent<unknown>) => {
    const m = welcomeMessage(e.data);
    if (m === 'show') void show();
    else if (m === 'closed') dismiss();
  });
}
