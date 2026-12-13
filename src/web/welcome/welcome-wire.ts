import { templateById, type TemplateId } from '../../core/templates';
import { connectEditor } from '../editor';
import { liveLayouts } from '../layout-live-wire';
import type { LayoutsClient } from '../layouts-client';
import { WelcomeDialog } from './welcome-ui';
import { applyChoice, hasSavedLayout, injectedSeen, seenStore, shouldShowWelcome, showWelcomeRequest, welcomeSteps, welcomeSuppressed, type SeenStore } from './welcome-state';

/**
 * Puts the first-run welcome on the page: once, at the first connection, when it was never seen,
 * no layout is saved and the URL has no ?welcome=0 (the store-media capture scripts add it). The
 * extension's "Bullpen: Show Welcome" reopens it. While it is open it takes every keydown first
 * (registered before Walk as Boss and the editor wire theirs), so B, E, WASD never reach the office.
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

const PREVIEW_MS = 220;

function pageSeenStore(): SeenStore {
  const editor = connectEditor();
  let storage: Storage | null = null;
  try {
    storage = globalThis.localStorage ?? null;
  } catch {
    storage = null;
  }
  return seenStore(storage, { injected: injectedSeen(window.__BULLPEN__?.welcomeSeen), tell: editor ? () => editor({ type: 'welcomeSeen' }) : undefined });
}

/** Hovered templates go live a moment later (applying a plan re-seats everyone); null puts the saved office back. */
function previewer(): (id: TemplateId | null) => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let shown = false;
  return (id) => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    const live = liveLayouts();
    if (!live) return;
    if (id === null) return void (shown && ((shown = false), void live.refresh()));
    timer = setTimeout(() => {
      shown = true;
      live.show(templateById(id)!.doc(), 'draft', live.activeKey());
    }, PREVIEW_MS);
  };
}

export function wireWelcome(deps: WelcomeDeps): Welcome {
  const seen = pageSeenStore();
  const preview = previewer();
  let dialog: WelcomeDialog | null = null;
  let checked = false;

  async function choose(id: TemplateId): Promise<string | null> {
    const r = await applyChoice(id, deps.layouts);
    if (r.kind === 'error') return r.message;
    if (r.kind === 'exists') return 'You already have a saved office, so it was kept. Change it in the office editor.';
    seen.markSeen();
    if (r.kind === 'saved') await liveLayouts()?.refresh();
    return null;
  }

  function closed(o: { readonly finished: boolean; readonly remember: boolean; readonly blank: boolean }): void {
    dialog = null;
    if (o.finished || o.remember) seen.markSeen();
    if (o.blank) deps.editBlank();
  }

  let opening = false;
  async function show(): Promise<void> {
    if (dialog || opening) return;
    opening = true;
    deps.closeEditor();
    const saved = await hasSavedLayout(deps.layouts);
    opening = false;
    dialog = new WelcomeDialog({ steps: welcomeSteps(saved), choose, preview, closed });
  }

  listen(() => dialog, show);
  const asked = window.__BULLPEN__?.showWelcome === true;
  return {
    connected: () => {
      if (checked) return;
      checked = true;
      if (asked) return void show();
      if (welcomeSuppressed(location.search) || seen.seen()) return;
      void hasSavedLayout(deps.layouts).then((saved) => (shouldShowWelcome({ suppressed: false, seen: seen.seen(), saved }) ? show() : undefined));
    },
    show,
    isOpen: () => dialog !== null,
  };
}

/** Keys go to the open dialog only; the extension's showWelcome reopens it. */
function listen(current: () => WelcomeDialog | null, show: () => Promise<void>): void {
  window.addEventListener('keydown', (e) => {
    const d = current();
    if (!d) return;
    d.key(e);
    e.stopImmediatePropagation();
  }, { capture: true });
  window.addEventListener('message', (e: MessageEvent<unknown>) => void (showWelcomeRequest(e.data) && show()));
}
