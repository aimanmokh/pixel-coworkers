import { editCommand } from '../../core/layout-doc/history';
import { requestEditorFrame } from '../editor-frame';
import { defaultDoc } from '../../core/layout-doc/default-doc';
import { DEFAULT_KEY } from '../../core/layout-doc/project-key';
import type { LayoutDoc } from '../../core/layout-doc/types';
import { fromTemplate, type TemplateId } from '../../core/templates';
import type { DraftStore, LocalDraft, PrefStore } from './drafts';
import type { EditorHost } from './host';
import { isDirty, nameError, projectChoices, resolveActive, saveState, shouldOfferRestore, type ActiveProject, type ProjectChoice, type ProjectRef } from './manager-state';

/**
 * The layout manager's controller: one office per project (docs/EDITOR.md, section 6). It works
 * out the active project, loads its layout (else the default, else the office as shipped), saves,
 * reverts, starts new layouts from templates, renames, imports, autosaves the draft locally, and
 * runs test mode. Replacing the draft (new, import, revert) is a command, so it can be undone;
 * switching project starts a fresh history. The DOM lives in manager-bar.ts.
 */

export type Source = 'project' | 'default' | 'shipped';
export type NoteKind = 'info' | 'good' | 'error';

export interface SessionState {
  readonly active: ActiveProject;
  /** Where the layout being edited came from. */
  readonly source: Source;
  /** The saved layout the draft is compared with (Revert goes back to it). */
  readonly saved: LayoutDoc;
  readonly choices: readonly ProjectChoice[];
  readonly busy: boolean;
  readonly note: { readonly text: string; readonly kind: NoteKind } | null;
  /** An autosaved draft that differs from the saved layout, offered back on open. */
  readonly restore: LocalDraft | null;
  readonly testing: boolean;
  /** When the draft was last autosaved here (ms), or null. */
  readonly autosaved: number | null;
}

const AUTOSAVE_MS = 700;

export class LayoutSession {
  state: SessionState;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private lastSaved: LayoutDoc | null = null;
  /** The key whose layout the controller holds (null until one loaded): reopening on it keeps the draft. */
  private loadedKey: string | null = null;
  /** The draft when the note was shown: the note goes once the draft changes after it. */
  private noteDoc: LayoutDoc | null = null;

  constructor(private readonly host: EditorHost, private readonly drafts: DraftStore, private readonly prefs: PrefStore, private readonly changed: () => void) {
    const shipped = defaultDoc();
    this.state = { active: { project: null, reason: 'none' }, source: 'shipped', saved: shipped, choices: [], busy: false, note: null, restore: null, testing: false, autosaved: null };
  }

  /** The key saves go to: the active project's, or the default when there is none. */
  key(): string {
    return this.state.active.project?.key ?? DEFAULT_KEY;
  }

  dirty(): boolean {
    return isDirty(this.state.saved, this.host.api.doc());
  }

  private set(patch: Partial<SessionState>): void {
    this.state = { ...this.state, ...patch };
    this.changed();
  }

  /** Show a note under the bar (what just happened, or why something was refused). */
  notify(text: string, kind: NoteKind = 'info'): void {
    this.noteDoc = this.host.api.doc();
    this.set({ note: { text, kind } });
  }

  private resolve(): ActiveProject {
    return resolveActive({ pinned: this.prefs.pinned(), workspace: this.host.projects.workspace(), recent: this.stickyRecent() });
  }

  /**
   * Among the latest sessions' projects, the one already being edited stays chosen while it is
   * known, else the one whose office the page shows (so every window edits the office on screen).
   */
  private stickyRecent(): readonly ProjectRef[] {
    const recent = this.host.projects.recent();
    const held = this.state.active.reason === 'recent' ? this.state.active.project?.key : this.host.projects.shown?.();
    const kept = held ? recent.find((p) => p.key === held) : undefined;
    return kept ? [kept, ...recent.filter((p) => p !== kept)] : recent;
  }

  /** The saved layout for a project: its own, else the default, else the office as shipped. */
  private async fetchFor(project: ProjectRef | null): Promise<{ doc: LayoutDoc; source: Source }> {
    const own = project ? await this.host.layouts.get(project.key) : null;
    if (own) return { doc: own, source: 'project' };
    const fallback = await this.host.layouts.get(DEFAULT_KEY);
    return fallback ? { doc: fallback, source: 'default' } : { doc: defaultDoc(), source: 'shipped' };
  }

  /** Put the active project's saved layout live (page start, a project switch). */
  async startup(): Promise<void> {
    const active = this.resolve();
    try {
      const { doc, source } = await this.fetchFor(active.project);
      this.lastSaved = doc;
      this.set({ active, saved: doc, source });
      if (source !== 'shipped') this.host.live.apply(doc);
    } catch {
      this.set({ active });
    }
  }

  /**
   * The editor opened: load the active project's layout into a fresh history, unless the draft
   * already held is for that project (closing keeps the draft and its undo history).
   */
  async open(): Promise<void> {
    const active = this.resolve();
    if (this.loadedKey !== (active.project?.key ?? DEFAULT_KEY)) return this.load(active);
    this.set({ active, note: null });
    this.refreshChoices();
  }

  private async load(active: ActiveProject): Promise<void> {
    this.set({ active, busy: true, note: null, restore: null });
    const { loaded, error } = await this.fetchSafely(active.project);
    this.host.api.reset(loaded.doc);
    this.loadedKey = error ? null : this.key();
    const local = this.drafts.load(this.key());
    this.set({ saved: loaded.doc, source: loaded.source, busy: false, restore: shouldOfferRestore(local, loaded.doc) ? local : null, autosaved: null });
    if (error) this.notify(error, 'error');
  }

  private async fetchSafely(project: ProjectRef | null): Promise<{ loaded: { doc: LayoutDoc; source: Source }; error: string | null }> {
    try {
      const loaded = await this.fetchFor(project);
      this.refreshChoices();
      return { loaded, error: null };
    } catch (err) {
      return { loaded: { doc: this.lastSaved ?? defaultDoc(), source: 'shipped' }, error: `${messageOf(err)} You can still edit; saving needs Pixel Coworkers running.` };
    }
  }

  private refreshChoices(): void {
    const known = [this.host.projects.workspace(), ...this.host.projects.recent(), this.prefs.pinned()].filter((p): p is ProjectRef => p !== null);
    const unique = [...new Map(known.map((p) => [p.key, p])).values()];
    this.host.layouts.list().then((saved) => this.set({ choices: projectChoices(saved, unique) }), () => this.set({ choices: projectChoices([], unique) }));
  }

  async switchTo(project: ProjectRef | null): Promise<void> {
    if (this.dirty()) this.flush();
    const pinned = this.prefs.pinned();
    if (pinned && project && pinned.key !== project.key) this.prefs.pin(project);
    await this.load({ project, reason: project ? (pinned ? 'pinned' : 'recent') : 'none' });
    this.notify(project ? `Editing ${project.name}'s office.` : 'Editing the default office for all projects.');
  }

  pin(on: boolean): void {
    const p = this.state.active.project;
    this.prefs.pin(on ? p : null);
    this.set({ active: on && p ? { project: p, reason: 'pinned' } : this.resolve() });
    this.notify(on && p ? `${p.name} is pinned: the office stays on it whatever else runs.` : 'Unpinned: the office follows the workspace project.');
  }

  /** The draft changed: a changed draft is saved locally a moment later, and an older note goes. */
  autosave(): void {
    if (this.state.note && this.noteDoc !== this.host.api.doc()) this.set({ note: null });
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), AUTOSAVE_MS);
  }

  /**
   * Save the draft locally now (the page is going away). An offered draft is never overwritten or
   * deleted before the user picks Restore or Discard.
   */
  flush(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.state.restore) return;
    if (!this.dirty()) return this.drafts.clearOwn(this.key());
    if (this.drafts.save(this.key(), this.host.api.doc())) this.set({ autosaved: Date.now() });
  }

  /** Drop the local draft once this layout is saved: this page's own, or one that is now the same. */
  private clearDraftOf(doc: LayoutDoc): void {
    const local = this.drafts.load(this.key());
    if (local && !isDirty(doc, local.doc)) this.drafts.clear(this.key());
    else this.drafts.clearOwn(this.key());
  }

  restoreDraft(): void {
    const r = this.state.restore;
    if (!r) return;
    this.replace('Restore draft', r.doc);
    this.set({ restore: null });
    this.notify('Your unsaved draft is back.', 'good');
  }

  discardDraft(): void {
    this.drafts.clear(this.key());
    this.set({ restore: null });
  }

  /** Swap the whole draft for another document, as one undoable step. */
  replace(label: string, doc: LayoutDoc): void {
    this.host.api.deselect();
    this.host.api.load(doc, label);
  }

  newFrom(id: TemplateId | 'copy'): void {
    const current = this.host.api.doc();
    const doc = id === 'copy' ? { ...current, name: copyName(current.name) } : fromTemplate(id);
    this.replace(id === 'copy' ? 'Duplicate layout' : 'New layout', doc);
    requestEditorFrame();
    this.notify(id === 'blank' ? 'A blank building. The problems list is your checklist.' : `New layout: ${doc.name}. Save to keep it.`);
  }

  rename(name: string): string | null {
    const error = nameError(name);
    if (error) return error;
    const trimmed = name.trim();
    if (trimmed !== this.host.api.doc().name) this.host.api.run(editCommand('Rename layout', (d: LayoutDoc) => ({ ...d, name: trimmed })));
    return null;
  }

  revert(): void {
    this.replace('Revert', this.state.saved);
    this.drafts.clearOwn(this.key());
    this.notify('Back to the saved layout.');
  }

  async save(asDefault = false): Promise<boolean> {
    const doc = this.host.api.doc();
    const check = saveState(this.host.api.issues());
    if (!check.canSave) return this.notify(`Fix ${check.summary.replace(' to fix', '')} before saving.`, 'error'), false;
    const key = asDefault ? DEFAULT_KEY : this.key();
    this.set({ busy: true });
    try {
      await this.host.layouts.put(key, doc);
    } catch (err) {
      this.set({ busy: false });
      this.notify(messageOf(err), 'error');
      return false;
    }
    this.refreshChoices();
    const project = this.state.active.project;
    if (key !== this.key() && project && this.state.source === 'project') {
      this.set({ busy: false });
      this.notify(`Saved as the default office. ${project.name} still uses its own layout: Save to change it too.`, 'good');
      return true;
    }
    this.markSavedAs(doc, key === DEFAULT_KEY ? 'default' : 'project');
    this.notify(asDefault ? 'Saved as the default office for every project without its own.' : `Saved for ${project?.name ?? 'all projects'}.`, 'good');
    return true;
  }

  /** The layout being edited is now saved (here, or the same one from another window). */
  private markSavedAs(doc: LayoutDoc, source: Source): void {
    this.clearDraftOf(doc);
    this.lastSaved = doc;
    this.host.api.markSaved();
    this.host.live.apply(doc);
    this.set({ busy: false, saved: doc, source, autosaved: null });
  }

  /** Delete the project's own layout: it falls back to the default office. */
  async useDefault(): Promise<void> {
    const project = this.state.active.project;
    if (!project) return;
    try {
      await this.host.layouts.remove(project.key);
      this.drafts.clear(project.key);
      await this.load(this.state.active);
      this.host.live.apply(this.state.saved);
      this.notify(`${project.name} now uses the default office.`, 'good');
    } catch (err) {
      this.notify(messageOf(err), 'error');
    }
  }

  tryIt(): boolean {
    if (!saveState(this.host.api.issues()).canSave) return this.notify('Fix the problems first: agents cannot work in this office yet.', 'error'), false;
    this.host.page.preview(null);
    this.host.live.tryDraft(this.host.api.doc());
    this.set({ testing: true, note: null });
    return true;
  }

  backToEdit(): void {
    this.host.live.restore();
    this.host.page.preview(this.host.api.doc());
    this.set({ testing: false });
    this.notify('Back to editing. The office is on the saved layout again.');
  }

  /** Another view saved or deleted a layout (the server's broadcast). */
  onBroadcast(key: string, doc: LayoutDoc | null, editing: boolean): void {
    const mine = key === this.key() || (key === DEFAULT_KEY && this.state.source !== 'project');
    if (!mine) return this.refreshChoices();
    const next = doc ?? defaultDoc();
    if (!isDirty(this.state.saved, next)) return;
    this.lastSaved = next;
    if (!this.state.testing) this.host.live.apply(next);
    if (!isDirty(next, this.host.api.doc())) return this.set({ saved: next }), this.host.api.markSaved();
    const keep = this.dirty();
    this.set({ saved: next });
    if (!keep) this.host.api.reset(next);
    if (editing || keep) this.notify(keep ? 'This layout was saved from another window. Your draft is kept; Revert loads theirs.' : 'Updated from another window.');
  }
}

function copyName(name: string): string {
  const base = `${name.replace(/ copy( \d+)?$/, '')} copy`;
  return base.length > 64 ? base.slice(0, 64) : base;
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong.';
}
