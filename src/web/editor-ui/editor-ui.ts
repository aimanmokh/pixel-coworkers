import type { DocIssue } from '../../core/layout-doc/validate';
import type { EditorController } from '../editor/editor';
import { rotateBuildingTo } from '../editor/tools/building-tools';
import { CatalogPanel } from './catalog-panel';
import { closeDialog, isDialogOpen } from './dialog';
import { CLOSE_HINT, closeHintShown, IDLE_ESC, pressFinalEsc, type EscCloseState } from './esc-close';
import { FrameDiff } from './frame-diff';
import { button, el, isTyping } from './dom';
import { isSaveChord, keyOwner, type KeyContext } from './key-scope';
import type { PrefStore } from './drafts';
import type { EditorHost } from './host';
import { icon } from './icons';
import { Inspector } from './inspector';
import { IssuesPanel } from './issues-panel';
import type { LayoutSession } from './layout-session';
import { ManagerBar } from './manager-bar';
import { saveState } from './manager-state';
import { actionFor, type EditorAction } from './shortcuts';
import { openShortcutsSheet } from './shortcuts-sheet';
import { StatusLine } from './status-line';
import { Toolbar } from './toolbar';
import { Tour } from './tour';

/**
 * The editor's chrome over the stage: the layout manager on top, the tool rail on the left, the
 * inspector and furniture catalog on the right, the problems and the status line at the bottom,
 * and the test-mode banner. It re-renders whatever changed once a frame while open and owns the
 * keyboard: the active tool's own keys first, then this map (tools, R rotate, Ctrl+S, ?, T, O,
 * Esc), then the controller's editing keys. Focus goes into the tool rail on open, back to "Edit
 * office" on close; F6 moves between regions.
 */

export interface EditorUiDeps {
  readonly root: HTMLElement;
  readonly toggle: HTMLButtonElement;
  readonly host: EditorHost & { readonly api: EditorController };
  readonly session: LayoutSession;
  readonly prefs: PrefStore;
}

/** A missing station ("The office needs a coffee counter.") names what to search the catalog for. */
const MISSING = /needs (?:a|an|at least \d+) ([a-z -]+?)s?(?: \(|\.)/i;
/** Map actions this layer runs itself; everything else falls through to the controller. */
const OWN = new Set<EditorAction['id']>(['tool', 'rotate', 'save', 'escape', 'help', 'test', 'building']);

export class EditorUi {
  private open = false;
  private raf = 0;
  private readonly frame = new FrameDiff<ReturnType<EditorController['doc']>>();
  private said = { text: '', at: 0 };
  private escClose: EscCloseState = IDLE_ESC;
  private readonly toolbar: Toolbar;
  private readonly catalog: CatalogPanel;
  private readonly inspector: Inspector;
  private readonly issues: IssuesPanel;
  private readonly status = new StatusLine();
  private readonly manager: ManagerBar;
  private readonly banner: HTMLElement;
  private readonly tour: Tour;

  constructor(private readonly d: EditorUiDeps) {
    const { host, session } = d;
    const { api, page } = host;
    this.toolbar = new Toolbar({ tool: (id) => this.useTool(id), undo: () => api.undo(), redo: () => api.redo(), turn: (o) => rotateBuildingTo(api, o), help: () => this.help(), plan: () => api.doc() });
    this.catalog = new CatalogPanel(host.catalog, {
      arm: (kind, opts) => page.arm(!opts?.drag && page.armed() === kind ? null : kind, opts),
      size: (size) => host.furniture.setSize(size),
      dragEnd: () => host.furniture.disarm(),
    });
    host.furniture.onChange(() => this.frame.invalidate());
    this.inspector = new Inspector(host);
    this.issues = new IssuesPanel({ show: (i) => this.showIssue(i) });
    this.manager = new ManagerBar({ session, host, root: d.root, close: () => this.close(), focusIssues: () => this.issues.focusFirst() });
    this.banner = el('div', { className: 'ed-test-banner', hidden: true, attrs: { role: 'status' } }, icon('play', 14),
      el('span', {}, el('b', { textContent: 'Trying your draft. ' }), 'The agents are using it now; nothing is saved.'), button('Back to edit', () => this.backToEdit(), { className: 'ed-btn ed-primary ed-small', title: 'Back to the editor (T or Esc)' }));
    this.tour = new Tour(d.root, () => d.prefs.setToured());
    const dock = el('aside', { className: 'ed-dock', attrs: { 'aria-label': 'Inspector and furniture' } }, this.inspector.node, this.catalog.node);
    d.root.replaceChildren(this.manager.node, this.toolbar.node, dock, el('div', { className: 'ed-bottom' }, this.issues.node, this.status.node), this.banner);
    d.toggle.addEventListener('click', () => (this.open ? this.close() : void this.show()));
    window.addEventListener('keydown', (e) => this.key(e), { capture: true });
  }

  /** Open and editable (false in test mode, so the office behaves as usual there). */
  isOpen(): boolean {
    return this.open && !this.d.session.state.testing;
  }

  async show(): Promise<void> {
    if (this.open) return;
    this.open = true;
    this.d.root.hidden = false;
    this.d.toggle.setAttribute('aria-pressed', 'true');
    this.toolbar.focus();
    window.dispatchEvent(new Event('resize'));
    this.loop();
    await this.d.session.open();
    this.d.host.page.preview(this.d.host.api.doc());
    if (!this.d.prefs.toured()) requestAnimationFrame(() => this.open && this.tour.start());
  }

  close(): void {
    if (!this.open) return;
    this.escClose = IDLE_ESC;
    if (this.d.session.state.testing) this.d.session.backToEdit();
    if (this.tour.isOpen()) this.tour.stop();
    closeDialog();
    this.d.host.page.arm(null);
    this.d.host.api.dispose();
    this.open = false;
    cancelAnimationFrame(this.raf);
    this.d.root.hidden = true;
    this.d.toggle.setAttribute('aria-pressed', 'false');
    this.d.host.page.preview(null);
    window.dispatchEvent(new Event('resize'));
    this.d.toggle.focus();
  }

  /**
   * P (or the rail's Furniture) switches to builder 3's furniture tool; the catalog arms it with a
   * piece. Focus stays put, so the next tool key still works; F6 reaches the catalog's search.
   */
  private useTool(id: Parameters<EditorController['setTool']>[0]): void {
    const { api, page } = this.d.host;
    if (id !== 'furniture') return page.arm(null), api.setTool(id);
    api.setTool('furniture');
    if (!page.armed()) api.say('Pick a piece in the catalog (F6 reaches its search), then click the floor, or drag it onto the office.');
  }

  private help(): void {
    openShortcutsSheet(this.d.root, () => this.open && this.tour.start());
  }

  private loop(): void {
    this.render();
    this.raf = requestAnimationFrame(() => this.open && this.loop());
  }

  /** Re-render the parts whose inputs changed since the last frame. */
  private render(): void {
    const { api, page } = this.d.host;
    const s = this.d.session.state;
    const text = api.status();
    if (text !== this.said.text) this.said = { text, at: performance.now() };
    const now = [api.doc(), api.selection(), api.issues(), api.tool(), page.armed(), s, api.undoLabel(), api.redoLabel(), this.d.host.furniture.armed()] as const;
    const changed = this.frame.next(now[0], now.slice(1));
    if (changed.doc) this.docChanged();
    this.d.root.classList.toggle('ed-testing', s.testing);
    this.banner.hidden = !s.testing;
    this.status.render({ tool: now[3], armed: now[4], cursor: page.cursor(), doc: now[0], message: this.statusMessage(), now: performance.now() });
    this.inspector.render();
    if (!changed.any) return;
    this.toolbar.render({ active: now[4] ? 'furniture' : now[3], undo: now[6], redo: now[7], orientation: now[0].orientation });
    this.catalog.render(now[4], now[8]?.size ?? 0);
    this.issues.render(now[2]);
    this.manager.render(s);
  }

  /** The "press Esc again" hint while a close is pending, else the editor's latest message. */
  private statusMessage(): { text: string; at: number } | null {
    const at = this.escClose.askedAt;
    if (at !== null && closeHintShown(this.escClose, performance.now())) return { text: CLOSE_HINT, at };
    return this.said.text ? this.said : null;
  }

  private docChanged(): void {
    this.d.session.autosave();
    if (!this.d.session.state.testing) this.d.host.page.preview(this.d.host.api.doc());
  }

  private showIssue(issue: DocIssue): void {
    const { api, page } = this.d.host;
    if (issue.piece || issue.room) api.select({ pieces: issue.piece ? [issue.piece] : [], rooms: issue.room ? [issue.room] : [] }, 'replace');
    if (issue.tiles.length > 0) return page.focusTiles(issue.tiles);
    const missing = MISSING.exec(issue.message)?.[1];
    if (missing && !issue.piece) this.catalog.find(missing.trim());
  }

  private backToEdit(): void {
    this.d.session.backToEdit();
    this.toolbar.focus();
  }

  private key(e: KeyboardEvent): void {
    if (!this.open) return;
    if (this.d.session.state.testing) return void (isSaveChord(e) && e.preventDefault()), this.testKey(e);
    const modal = this.tour.isOpen() || isDialogOpen();
    if (e.key === 'F6' && !modal) return this.cycleRegion(e);
    const owner = keyOwner({ key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, modal, ...this.focusContext(e.target) });
    if (owner === 'pass') return;
    if (owner === 'editor') return void (this.handled(e) && (e.preventDefault(), e.stopImmediatePropagation()));
    e.preventDefault();
    if (owner === 'block') return;
    e.stopImmediatePropagation();
    if (owner === 'save') return void this.saveKey();
    this.toolbar.focus();
  }

  /** Where focus is, for keyOwner: a field, the furniture search, a menu, or a focus-moving widget. */
  private focusContext(target: EventTarget | null): Pick<KeyContext, 'typing' | 'search' | 'popover' | 'widget'> {
    const at = target instanceof HTMLElement ? target : null;
    return {
      typing: isTyping(target),
      search: at?.closest('.ed-search') != null,
      popover: at?.closest('.ed-pop') != null,
      widget: at?.closest('.ed-issues-list, .ed-tabs, .ed-grid, .ed-rail') != null,
    };
  }

  /** The active tool's own keys, then the map, then the controller's editing keys. */
  private handled(e: KeyboardEvent): boolean {
    const { api } = this.d.host;
    if (api.activeTool().keydown?.(e, api)) return true;
    const action = actionFor(e);
    if (action && OWN.has(action.id)) return this.run(action);
    return api.keydown(e);
  }

  private testKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape' && e.key !== 't' && e.key !== 'T') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    this.backToEdit();
  }

  private run(a: EditorAction): boolean {
    const { api, page } = this.d.host;
    switch (a.id) {
      case 'tool': return this.useTool(a.tool), true;
      case 'rotate': return page.armed() ? this.d.host.furniture.turn(a.by === 270 ? 270 : 90) : api.rotate(a.by === 0 ? 90 : a.by), true;
      case 'save': return void this.saveKey(), true;
      case 'escape': return this.escape();
      case 'help': return this.help(), true;
      case 'test': return this.d.session.tryIt() || this.issues.focusFirst(), true;
      case 'building': return this.toolbar.toggleSides(), true;
      default: return false;
    }
  }

  private async saveKey(): Promise<void> {
    if (!this.manager.commitPendingName()) return;
    if (!saveState(this.d.host.api.issues()).canSave) return this.issues.focusFirst();
    await this.d.session.save();
  }

  /** Esc: stop placing, then back to Select, then deselect, then ask, then close (a second Esc within 1.5 s). */
  private escape(): boolean {
    const { api, page } = this.d.host;
    if (this.stepBack(api, page)) return (this.escClose = IDLE_ESC), true;
    const { state, close } = pressFinalEsc(this.escClose, performance.now());
    this.escClose = state;
    if (close) this.close();
    return true;
  }

  /** One Esc step short of closing; false when there is nothing left to step back from. */
  private stepBack(api: EditorHost['api'], page: EditorHost['page']): boolean {
    if (page.armed()) return page.arm(null), true;
    if (api.tool() !== 'select') return api.setTool('select'), true;
    const sel = api.selection();
    if (sel.pieces.size + sel.rooms.size > 0) return api.deselect(), true;
    return false;
  }

  private cycleRegion(e: KeyboardEvent): void {
    e.preventDefault();
    const regions = ['.ed-manager', '.ed-toolbar', '.ed-inspector', '.ed-catalog', '.ed-issues'].map((s) => this.d.root.querySelector<HTMLElement>(s)!);
    const at = regions.findIndex((r) => r.contains(document.activeElement));
    const next = regions[(at + (e.shiftKey ? -1 : 1) + regions.length) % regions.length]!;
    next.querySelector<HTMLElement>('[tabindex="0"], button:not([disabled]), input')?.focus();
  }
}
