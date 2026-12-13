import type { DocIssue } from '../../core/layout-doc/validate';
import { CatalogPanel } from './catalog-panel';
import { closeDialog, isDialogOpen } from './dialog';
import { button, el, isTyping } from './dom';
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
 * and the test-mode banner. It is built on EditorApi and the host (host.ts) alone, re-renders
 * whatever changed once a frame while open, owns the keyboard map, and moves focus sensibly:
 * into the tool rail on open, back to "Edit office" on close, F6 between regions.
 */

export interface EditorUiDeps {
  readonly root: HTMLElement;
  readonly toggle: HTMLButtonElement;
  readonly host: EditorHost;
  readonly session: LayoutSession;
  readonly prefs: PrefStore;
}

/** A missing station ("The office needs a coffee counter.") names what to search the catalog for. */
const MISSING = /needs (?:a|an|at least \d+) ([a-z -]+?)s?(?: \(|\.)/i;

export class EditorUi {
  private open = false;
  private raf = 0;
  private last: readonly unknown[] = [];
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
    this.toolbar = new Toolbar({ tool: (id) => host.tools.use(id), undo: () => host.history.undo(), redo: () => host.history.redo(), turn: (o) => host.api.run(host.ops.setOrientation(o)), help: () => openShortcutsSheet(d.root) });
    this.catalog = new CatalogPanel(host.catalog, { arm: (kind) => host.tools.arm(kind) });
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
    this.loop();
    await this.d.session.open();
    this.d.host.view.preview(this.d.host.api.doc());
    if (!this.d.prefs.toured()) requestAnimationFrame(() => this.tour.start());
  }

  close(): void {
    if (!this.open) return;
    if (this.d.session.state.testing) this.d.session.backToEdit();
    if (this.tour.isOpen()) this.tour.stop();
    closeDialog();
    this.open = false;
    cancelAnimationFrame(this.raf);
    this.d.root.hidden = true;
    this.d.toggle.setAttribute('aria-pressed', 'false');
    this.d.host.view.preview(null);
    this.d.toggle.focus();
  }

  private loop(): void {
    this.render();
    this.raf = requestAnimationFrame(() => this.open && this.loop());
  }

  /** Re-render the parts whose inputs changed since the last frame. */
  private render(): void {
    const { api, tools, history } = this.d.host;
    const s = this.d.session.state;
    const now = [api.doc(), api.selection(), api.issues(), tools.active(), tools.armed(), tools.cursor(), tools.message(), s, history.undoLabel(), history.redoLabel()] as const;
    const was = this.last;
    this.last = now;
    if (was[0] !== undefined && was[0] !== now[0]) this.docChanged();
    this.d.root.classList.toggle('ed-testing', s.testing);
    this.banner.hidden = !s.testing;
    this.status.render({ tool: now[3], armed: now[4], cursor: now[5], doc: now[0], message: now[6], now: performance.now() });
    if (now.slice(0, 5).every((v, i) => v === was[i]) && now.slice(7).every((v, i) => v === was[i + 7])) return;
    this.toolbar.render({ active: now[3], undo: now[8], redo: now[9], orientation: now[0].orientation });
    this.catalog.render(now[4]);
    this.inspector.render();
    this.issues.render(now[2]);
    this.manager.render(s);
  }

  private docChanged(): void {
    this.d.session.autosave();
    if (!this.d.session.state.testing) this.d.host.view.preview(this.d.host.api.doc());
  }

  private showIssue(issue: DocIssue): void {
    const { api, view } = this.d.host;
    if (issue.piece || issue.room) api.select({ pieces: issue.piece ? [issue.piece] : [], rooms: issue.room ? [issue.room] : [] }, 'replace');
    if (issue.tiles.length > 0) return view.focusTiles(issue.tiles);
    const missing = MISSING.exec(issue.message)?.[1];
    if (missing && !issue.piece) this.catalog.find(missing.trim());
  }

  private backToEdit(): void {
    this.d.session.backToEdit();
    this.toolbar.focus();
  }

  private key(e: KeyboardEvent): void {
    if (!this.open || this.tour.isOpen() || isDialogOpen()) return;
    if (this.d.session.state.testing) return this.testKey(e);
    if (e.key === 'F6') return this.cycleRegion(e);
    if (isTyping(e.target) && !((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's')) return;
    const action = actionFor(e);
    if (!action || !this.run(action)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  private testKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape' && e.key !== 't' && e.key !== 'T') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    this.backToEdit();
  }

  /** Run a keyboard action; false lets the key through (arrows pan the camera with nothing selected). */
  private run(a: EditorAction): boolean {
    const { tools, history, clipboard, api } = this.d.host;
    const selected = api.selection().pieces.size + api.selection().rooms.size > 0;
    switch (a.id) {
      case 'tool': return tools.use(a.tool), true;
      case 'rotate': return api.selection().pieces.size > 0 ? clipboard.rotateSelection(a.by) : api.say('Select a piece to turn it.'), true;
      case 'nudge': return api.selection().pieces.size > 0 && (clipboard.nudgeSelection(a.dx, a.dy), true);
      case 'undo': return history.undo(), true;
      case 'redo': return history.redo(), true;
      case 'duplicate': return clipboard.duplicate(), true;
      case 'copy': return clipboard.copy(), true;
      case 'paste': return clipboard.paste(), true;
      case 'selectAll': return clipboard.selectAll(), true;
      case 'delete': return selected && (clipboard.deleteSelection(), true);
      case 'save': return void this.saveKey(), true;
      case 'escape': return this.escape(), true;
      case 'help': return openShortcutsSheet(this.d.root), true;
      case 'test': return this.d.session.tryIt() || this.issues.focusFirst(), true;
      case 'building': return this.toolbar.toggleSides(), true;
    }
  }

  private async saveKey(): Promise<void> {
    if (!saveState(this.d.host.api.issues()).canSave) return this.issues.focusFirst();
    await this.d.session.save();
  }

  /** Esc: stop placing, then deselect, then close. */
  private escape(): void {
    const { tools, api } = this.d.host;
    if (tools.armed() || tools.active() !== 'select') return tools.use('select');
    const sel = api.selection();
    if (sel.pieces.size + sel.rooms.size > 0) return api.select({ pieces: [], rooms: [] }, 'replace');
    this.close();
  }

  private cycleRegion(e: KeyboardEvent): void {
    e.preventDefault();
    const regions = ['.ed-manager', '.ed-toolbar', '.ed-inspector', '.ed-catalog', '.ed-issues'].map((s) => this.d.root.querySelector<HTMLElement>(s)!);
    const at = regions.findIndex((r) => r.contains(document.activeElement));
    const next = regions[(at + (e.shiftKey ? -1 : 1) + regions.length) % regions.length]!;
    const target = next.querySelector<HTMLElement>('[tabindex="0"], button:not([disabled]), input');
    target?.focus();
  }
}
