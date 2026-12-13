import { exportDoc, importDocFile } from '../layout-io';
import { button, el } from './dom';
import { confirmDialog } from './dialog';
import { openGallery } from './gallery';
import type { EditorHost } from './host';
import { icon } from './icons';
import type { LayoutSession, SessionState } from './layout-session';
import { nameOutcome, savedLabel, saveState, type NameEnd } from './manager-state';
import { menuItem, popover, type Popover } from './popover';

/**
 * The layout manager along the top of the stage: which project's office this is (switcher and
 * pin), the layout's name (click to rename), whether it is saved, New (template gallery), File
 * (import, export, revert, save as default, use the default), Try it, Save and Done. Save and Try
 * it stay reachable while errors remain, but only say why and jump to the problems.
 */

export interface ManagerDeps {
  readonly session: LayoutSession;
  readonly host: EditorHost;
  /** Where dialogs go (the editor root). */
  readonly root: HTMLElement;
  close(): void;
  focusIssues(): void;
}

const REASON: Readonly<Record<SessionState['active']['reason'], string>> = { pinned: 'Pinned', workspace: 'Workspace', recent: 'Latest session', none: 'All projects' };
/** What an export did, in words that do not suggest the layout was saved. */
const EXPORTED: Readonly<Record<string, string>> = {
  Saved: 'Exported a copy of the draft as a file. The layout itself is not saved yet.',
  Copied: 'Copied the draft to the clipboard as JSON. The layout itself is not saved yet.',
  'Not allowed here': 'Export is not allowed here.',
};
const time = (ms: number): string => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export class ManagerBar {
  readonly node: HTMLElement;
  private readonly project: HTMLButtonElement;
  private readonly projects: Popover;
  private readonly name: HTMLButtonElement;
  private readonly nameInput: HTMLInputElement;
  private readonly pill = el('span', { className: 'ed-pill' });
  private readonly save: HTMLButtonElement;
  private readonly tryIt: HTMLButtonElement;
  private readonly notes = el('div', { className: 'ed-notes', attrs: { 'aria-live': 'polite' } });
  private readonly file: HTMLInputElement;
  private readonly fileMenu: Popover;

  constructor(private readonly d: ManagerDeps) {
    this.project = button('Project', () => undefined, { className: 'ed-btn ed-project', title: 'Which project this office is for' });
    this.projects = popover(this.project, 'Projects', () => this.projectItems(), 'ed-projects');
    this.nameInput = el('input', { className: 'ed-input ed-name-input', hidden: true, maxLength: 64, attrs: { 'aria-label': 'Layout name', autocomplete: 'off' } });
    this.name = button('Rename the layout', () => this.editName(), { className: 'ed-name', title: 'Click to rename' });
    this.nameInput.addEventListener('keydown', (e) => this.nameKey(e));
    this.nameInput.addEventListener('blur', () => void this.finishName('blur'));
    this.file = el('input', { type: 'file', accept: 'application/json,.json', hidden: true, attrs: { 'aria-hidden': 'true', tabindex: '-1' } });
    this.file.addEventListener('change', () => void this.importPicked());
    const fileButton = button('File', () => undefined, { className: 'ed-btn', title: 'Import, export, revert, defaults' }, icon('save', 14), el('span', { textContent: 'File' }));
    this.fileMenu = popover(fileButton, 'Layout file', () => this.fileItems(), 'ed-file-menu');
    const newButton = button('New layout', () => openGallery(d.root, d.host.api.doc(), (id) => d.session.newFrom(id)), { className: 'ed-btn', title: 'New layout from a template' }, icon('plus', 14), el('span', { textContent: 'New' }));
    this.tryIt = button('Try it', () => this.test(), { className: 'ed-btn ed-try', title: 'Let the agents use this draft now (T)' }, icon('play', 14), el('span', { textContent: 'Try it' }));
    this.save = button('Save', () => void this.doSave(), { className: 'ed-btn ed-primary ed-save', title: 'Save (Ctrl+S)' }, icon('save', 14), el('span', { textContent: 'Save' }));
    const done = button('Close the editor', () => d.close(), { className: 'ed-btn ed-icon-btn ed-done', title: 'Close the editor (your draft is kept)' }, icon('close', 14));
    const left = el('div', { className: 'ed-bar-left' }, el('div', { className: 'ed-anchor' }, this.project, this.projects.node), el('span', { className: 'ed-bar-sep', attrs: { 'aria-hidden': 'true' } }), this.name, this.nameInput, this.pill);
    const right = el('div', { className: 'ed-bar-right' }, newButton, el('div', { className: 'ed-anchor' }, fileButton, this.fileMenu.node), this.file, this.tryIt, this.save, done);
    this.node = el('header', { className: 'ed-manager', attrs: { 'aria-label': 'Layout' } }, el('div', { className: 'ed-bar' }, left, right), this.notes);
  }

  render(s: SessionState): void {
    const p = s.active.project;
    this.project.replaceChildren(icon(s.active.reason === 'pinned' ? 'pin' : 'building', 14), el('span', { className: 'ed-project-text' }, el('small', { textContent: REASON[s.active.reason] }), el('b', { textContent: p?.name ?? 'Default office' })), el('span', { className: 'ed-caret', attrs: { 'aria-hidden': 'true' } }));
    this.project.setAttribute('aria-label', `Project: ${p?.name ?? 'default office for all projects'}. Switch project`);
    this.renderName();
    this.renderPill(s);
    const check = saveState(this.d.host.api.issues());
    const blocked = !check.canSave || s.busy;
    this.save.setAttribute('aria-disabled', String(blocked));
    this.save.title = !check.canSave ? `Save is off: ${check.summary}. Click to see them.` : s.busy ? 'Working…' : 'Save (Ctrl+S)';
    this.tryIt.setAttribute('aria-disabled', String(!check.canSave));
    this.tryIt.title = check.canSave ? 'Let the agents use this draft now (T)' : `Try it is off: ${check.summary}.`;
    this.renderNotes(s);
  }

  private renderName(): void {
    const name = this.d.host.api.doc().name;
    if (this.nameInput.hidden) this.name.replaceChildren(el('span', { textContent: name }), el('span', { className: 'ed-pencil', textContent: '✎', attrs: { 'aria-hidden': 'true' } }));
    this.name.setAttribute('aria-label', `Layout name: ${name}. Rename`);
  }

  private renderPill(s: SessionState): void {
    const dirty = this.d.session.dirty();
    const text = s.busy ? 'Working…' : dirty ? (s.autosaved ? `Unsaved · draft kept ${time(s.autosaved)}` : 'Unsaved changes') : savedLabel(s.source, s.active.project !== null);
    this.pill.textContent = text;
    this.pill.dataset.state = dirty ? 'dirty' : 'clean';
  }

  private renderNotes(s: SessionState): void {
    const kids: HTMLElement[] = [];
    if (s.restore) {
      kids.push(el('div', { className: 'ed-note ed-note-restore' }, icon('revert', 14), el('span', { textContent: `You have an unsaved draft of "${s.restore.doc.name}" from ${time(s.restore.at)}.` }),
        button('Restore it', () => this.d.session.restoreDraft(), { className: 'ed-btn ed-primary ed-small' }), button('Discard', () => this.d.session.discardDraft(), { className: 'ed-btn ed-quiet ed-small' })));
    }
    if (s.note) kids.push(el('div', { className: `ed-note ed-note-${s.note.kind}` }, icon(s.note.kind === 'error' ? 'warning' : s.note.kind === 'good' ? 'check' : 'help', 14), el('span', { textContent: s.note.text })));
    const sig = kids.map((k) => k.textContent).join('|');
    if (this.notes.dataset.sig !== sig) {
      this.notes.dataset.sig = sig;
      this.notes.replaceChildren(...kids);
    }
  }

  private projectItems(): HTMLElement[] {
    const { session } = this.d;
    const s = session.state;
    const active = s.active.project?.key ?? null;
    const items = s.choices.map((c) => menuItem(c.name, c.layout ? `Own office: ${c.layout}` : 'Uses the default office', () => (this.projects.close(), void session.switchTo({ key: c.key, name: c.name })), { current: c.key === active }));
    const fallback = menuItem('Default office', 'For projects without their own', () => (this.projects.close(), void session.switchTo(null)), { current: active === null });
    const pinned = s.active.reason === 'pinned';
    const pin = menuItem(pinned ? 'Unpin this project' : 'Pin this project', pinned ? 'Follow the workspace again' : 'Keep the office on it whatever runs', () => (this.projects.close(), session.pin(!pinned)), { disabled: active === null });
    return [el('p', { className: 'ed-pop-title', textContent: 'Projects' }), ...(items.length > 0 ? items : [el('p', { className: 'ed-pop-note', textContent: 'No project sessions yet.' })]), fallback, el('hr'), pin];
  }

  private fileItems(): HTMLElement[] {
    const { session, host } = this.d;
    const close = (fn: () => void) => () => (this.fileMenu.close(false), fn());
    const project = session.state.active.project;
    return [
      menuItem('Import JSON…', 'Load a layout file', close(() => this.file.click())),
      menuItem('Export JSON', 'Download this draft', close(() => void exportDoc(host.api.doc()).then((r) => host.api.say(EXPORTED[r] ?? `Export: ${r.toLowerCase()}.`)))),
      el('hr'),
      menuItem('Revert to saved', 'Throw away the changes', close(() => session.revert()), { disabled: !session.dirty() }),
      menuItem('Save as default', 'For every project without its own', close(() => void session.save(true))),
      menuItem('Use the default office', project ? `Delete ${project.name}'s own layout` : 'No project selected', close(() => this.confirmUseDefault()), { danger: true, disabled: !project || session.state.source !== 'project' }),
    ];
  }

  private confirmUseDefault(): void {
    const name = this.d.session.state.active.project?.name ?? '';
    confirmDialog(this.d.root, { title: 'Delete this layout?', text: `${name}'s own office layout will be deleted and it will use the default office. This cannot be undone.`, yes: 'Delete layout', danger: true, onYes: () => void this.d.session.useDefault() });
  }

  private async importPicked(): Promise<void> {
    const file = this.file.files?.[0];
    this.file.value = '';
    if (!file) return;
    const r = await importDocFile(file);
    if (!r.ok) return this.d.session.notify(`Import: ${r.error}`, 'error');
    this.d.session.replace('Import', r.doc);
    this.d.session.notify(r.note, r.errors > 0 ? 'info' : 'good');
  }

  private editName(): void {
    this.nameInput.value = this.d.host.api.doc().name;
    this.name.hidden = true;
    this.nameInput.hidden = false;
    this.nameInput.select();
    this.nameInput.focus();
  }

  /** Enter commits (and is not passed on, so the name button does not reopen the field); Esc cancels. */
  private nameKey(e: KeyboardEvent): void {
    if (e.key === 'Enter') return e.preventDefault(), void this.finishName('enter');
    if (e.key === 'Escape') return e.stopPropagation(), this.closeName(true);
  }

  /** Commit a name still being typed (Ctrl+S saves it too). False when it must be fixed first. */
  commitPendingName(): boolean {
    return this.finishName('save');
  }

  private finishName(how: NameEnd): boolean {
    if (this.nameInput.hidden) return true;
    const outcome = nameOutcome(this.nameInput.value, how);
    if (outcome.kind === 'commit') this.d.session.rename(this.nameInput.value);
    else this.d.session.notify(outcome.error, 'error');
    if (outcome.kind === 'fix') return false;
    this.closeName(how !== 'blur');
    return true;
  }

  /** Back to the name button, showing the current name; focus follows unless it already moved on. */
  private closeName(focus: boolean): void {
    this.nameInput.hidden = true;
    this.name.hidden = false;
    this.renderName();
    if (focus) this.name.focus();
  }

  private async doSave(): Promise<void> {
    if (!this.commitPendingName()) return;
    if (!saveState(this.d.host.api.issues()).canSave) return this.d.focusIssues();
    await this.d.session.save();
  }

  private test(): void {
    if (!this.d.session.tryIt()) this.d.focusIssues();
  }
}
