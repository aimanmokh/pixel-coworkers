import { docPlan } from '../core/layout-doc/world';
import { defaultDoc } from '../core/layout-doc/default-doc';
import { migrateSavedV2 } from '../core/layout-doc/migrate';
import { parseDoc } from '../core/layout-doc/parse';
import { DEFAULT_KEY, isLayoutKey } from '../core/layout-doc/project-key';
import type { LayoutDoc } from '../core/layout-doc/types';
import { layoutNotice } from '../core/layout-file';
import type { ServerMessage } from '../core/types';

/**
 * Which office the page shows, and keeping it live (docs/EDITOR.md, "Which layout the page shows").
 *
 * The ACTIVE project is the one the user pinned (remembered in localStorage) > the workspace
 * project the server was started for (hello) > the project of the first lead session seen > none.
 * It stays put once chosen: a second project's sessions never switch the office (no re-seating
 * churn); only a pin, or a workspace named by a new hello, does.
 *
 * The page shows /api/layouts/<active>; failing that /api/layouts/default; failing that the old
 * version 2 layout (the `layout` config) migrated, or the office as shipped. A `layout` broadcast
 * for the key in use re-applies it; one for another key is ignored.
 */

/**
 * Where a shown office came from: a project's own layout, the global default, the old v2 file, the
 * code, or the editor's unsaved draft (shown while editing or trying it; broadcasts wait until a refresh).
 */
export type LayoutSource = 'project' | 'default' | 'legacy' | 'shipped' | 'draft';

/** A project the page has heard of: its layout key and the name to show. */
export interface KnownProject {
  readonly key: string;
  readonly name: string;
}

export interface LayoutLiveDeps {
  /** GET /api/layouts/<key>: the document, or null (none saved, unreachable, invalid). */
  fetchDoc(key: string): Promise<unknown>;
  /** Put a document on screen and re-seat everyone (office-reset applyOfficeDoc). */
  apply(doc: LayoutDoc): void;
  /** Say something in the status line (an outdated old layout). */
  notice(text: string): void;
  readonly storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
}

const PIN_KEY = 'bullpen.layout.pin';

export class LayoutLive {
  private workspace: KnownProject | null = null;
  private recent: string | null = null;
  private readonly seen = new Map<string, string>();
  private legacyDoc: unknown = null;
  private shownPlan = '';
  private ticket = 0;
  source: LayoutSource = 'shipped';
  shownKey: string | null = null;

  constructor(private readonly deps: LayoutLiveDeps) {}

  /** The pinned project's key, if the user pinned one. */
  pinned(): string | null {
    const v = this.deps.storage?.getItem(PIN_KEY) ?? null;
    return isLayoutKey(v) ? v : null;
  }

  /** The key whose layout the page shows (DEFAULT_KEY when no project is known). */
  activeKey(): string {
    return this.pinned() ?? this.workspace?.key ?? this.recent ?? DEFAULT_KEY;
  }

  /** The workspace project the server was started for, if it named one. */
  workspaceProject(): KnownProject | null {
    return this.workspace;
  }

  /** Projects of the lead sessions seen, the most recently active first. */
  recentProjects(): KnownProject[] {
    return [...this.seen].map(([key, name]) => ({ key, name })).reverse();
  }

  /** Pin a project (null unpins) and show its office. */
  pin(key: string | null): Promise<void> {
    if (key !== null && isLayoutKey(key)) this.deps.storage?.setItem(PIN_KEY, key);
    else this.deps.storage?.removeItem(PIN_KEY);
    return this.refresh();
  }

  /** Every server message passes through here first. */
  see(m: ServerMessage): void {
    if (m.type === 'hello') return void this.hello(m);
    if (m.type === 'layout') return void this.broadcast(m.key, m.doc);
    if (m.type === 'event' && m.event.t === 'session') this.sessionSeen(m.event.projectKey, m.event.project);
  }

  /** The old version 2 layout (the `layout` config) arrived or changed. */
  legacy(doc: unknown): void {
    this.legacyDoc = doc;
    if (this.source === 'legacy' || this.source === 'shipped') this.showLegacy();
  }

  /** Show a document now (the editor's test mode, an applied draft), whatever is saved. */
  show(doc: LayoutDoc, source: LayoutSource, key: string | null): void {
    this.ticket += 1;
    this.source = source;
    this.shownKey = key;
    // Windows are not in the plan (they reach the picture through WORLD_WINDOWS): a window-only change must still apply
    const plan = JSON.stringify([{ ...docPlan(doc), name: '' }, doc.rooms.map((r) => r.type), doc.windows]);
    if (plan === this.shownPlan) return;
    this.shownPlan = plan;
    this.deps.apply(doc);
  }

  /** Load the active project's office (or the default, or the old file, or the shipped one) and show it. */
  async refresh(): Promise<void> {
    const ticket = ++this.ticket;
    const key = this.activeKey();
    const own = key === DEFAULT_KEY ? null : parseDoc(await this.deps.fetchDoc(key));
    const fallback = own ? null : parseDoc(await this.deps.fetchDoc(DEFAULT_KEY));
    if (ticket !== this.ticket) return;
    if (own) return this.show(own, 'project', key);
    if (fallback) return this.show(fallback, 'default', DEFAULT_KEY);
    this.showLegacy();
  }

  private hello(m: Extract<ServerMessage, { type: 'hello' }>): void {
    this.workspace = m.project && isLayoutKey(m.project.key) ? { key: m.project.key, name: m.project.name } : null;
    const leads = m.sessions.filter((e) => e.t === 'session').sort((a, b) => b.lastActive - a.lastActive);
    for (const s of [...leads].reverse()) this.remember(s.projectKey, s.project);
    for (const s of leads) if (this.recent === null && isLayoutKey(s.projectKey)) this.recent = s.projectKey;
    void this.refresh();
  }

  private remember(key: string | undefined, name: string): void {
    if (!isLayoutKey(key)) return;
    this.seen.delete(key);
    this.seen.set(key, name);
  }

  private sessionSeen(key: string | undefined, name: string): void {
    this.remember(key, name);
    if (this.recent !== null || !isLayoutKey(key)) return;
    const before = this.activeKey();
    this.recent = key;
    if (this.activeKey() !== before) void this.refresh();
  }

  private broadcast(key: string, raw: unknown): void {
    if (this.source === 'draft') return;
    const active = this.activeKey();
    const inUse = key === active || (key === DEFAULT_KEY && this.source !== 'project');
    if (!inUse) return;
    const doc = raw === null ? null : parseDoc(raw);
    if (doc) this.show(doc, key === active && key !== DEFAULT_KEY ? 'project' : 'default', key);
    else void this.refresh();
  }

  private showLegacy(): void {
    const saved = this.legacyDoc === null ? null : migrateSavedV2(this.legacyDoc);
    const doc = saved && !('outdated' in saved) ? saved : defaultDoc();
    this.show(doc, saved && !('outdated' in saved) ? 'legacy' : 'shipped', null);
    const note = layoutNotice(this.legacyDoc);
    if (note !== null) this.deps.notice(note);
  }
}
