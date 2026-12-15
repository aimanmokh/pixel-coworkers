import type { Entry, History } from '../core/history';
import type { Character } from './character';
import { hasTerminal } from './editor';
import { drawerHeading } from './drawer-heading';
import { portraitUrl } from './people/portrait';

/**
 * The session drawer: the full record of one agent's session (prompts,
 * replies, every tool call with its whole output). Opened by clicking a
 * coworker or their name. All text goes in via textContent.
 */

const OPEN_OUTPUT_LINES = 14;
const STATUS_TEXT: Readonly<Record<string, string>> = { running: 'running…', ok: 'done', fail: 'failed', denied: 'denied by you' };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function time(at: number): string {
  const d = new Date(Date.now() - (performance.now() - at));
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function renderEntry(e: Entry, safe: boolean): HTMLElement {
  const item = el('li', `entry entry-${e.kind}${e.status ? ` st-${e.status}` : ''}`);
  const head = el('div', 'entry-head');
  head.append(el('time', '', time(e.at)), el('b', '', e.kind === 'tool' ? (e.toolKind ?? 'Tool') : e.title));
  if (e.kind === 'tool') {
    head.append(el('span', 'entry-label', safe ? '…' : e.title));
    head.append(el('span', 'entry-status', STATUS_TEXT[e.status ?? 'running'] ?? ''));
  }
  item.append(head);
  if (e.body && !(e.kind === 'tool' && e.body === e.title)) {
    item.append(el(e.kind === 'tool' ? 'pre' : 'div', 'entry-body', safe ? '… hidden in stream-safe mode' : e.body));
  }
  if (e.output) {
    const lines = e.output.split('\n').length;
    const box = el('details', 'entry-output');
    box.open = lines <= OPEN_OUTPUT_LINES;
    box.append(el('summary', '', `Output · ${lines} line${lines === 1 ? '' : 's'}`));
    box.append(el('pre', '', safe ? '… hidden in stream-safe mode' : e.output));
    item.append(box);
  }
  return item;
}

export class SessionDrawer {
  private sid: string | null = null;
  private shownVersion = -1;
  private readonly root: HTMLElement;
  private readonly title: HTMLElement;
  private readonly sub: HTMLElement;
  private readonly portrait: HTMLImageElement;
  private readonly list: HTMLOListElement;

  private readonly terminal: HTMLButtonElement;
  private readonly lookButton: HTMLButtonElement;
  private current: Character | null = null;
  private readonly minButton: HTMLButtonElement;
  /** Folded to its header: the record is out of the way but the camera keeps following. */
  private minimised = false;

  constructor(
    root: HTMLElement,
    private readonly history: History,
    /** Set inside the editor: shows the session's terminal. */
    private readonly onTerminal: ((sid: string) => void) | null = null,
    /** Opens the look panel for a lead, when allowed right now (not in stream-safe mode). */
    private readonly look: { readonly allowed: () => boolean; readonly open: (ch: Character) => void } | null = null,
  ) {
    this.root = root;
    this.terminal = root.querySelector<HTMLButtonElement>('[data-drawer-terminal]')!;
    this.lookButton = root.querySelector<HTMLButtonElement>('[data-drawer-look]')!;
    this.lookButton.addEventListener('click', () => {
      if (this.current) this.look?.open(this.current);
    });
    this.terminal.addEventListener('click', () => {
      if (this.sid) this.onTerminal?.(this.sid);
    });
    this.title = root.querySelector<HTMLElement>('[data-drawer-title]')!;
    this.sub = root.querySelector<HTMLElement>('[data-drawer-sub]')!;
    this.portrait = root.querySelector<HTMLImageElement>('[data-drawer-portrait]')!;
    this.list = root.querySelector<HTMLOListElement>('[data-drawer-list]')!;
    this.minButton = root.querySelector<HTMLButtonElement>('[data-drawer-min]')!;
    this.minButton.addEventListener('click', () => this.setMinimised(!this.minimised));
    root.querySelector('[data-drawer-close]')?.addEventListener('click', () => this.close());
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.close();
    });
  }

  open(ch: Character): void {
    this.sid = ch.sid;
    this.current = ch;
    this.lookButton.hidden = !this.look?.allowed() || ch.isSubagent();
    this.shownVersion = -1;
    this.heading(true);
    this.terminal.hidden = !this.onTerminal || !hasTerminal(ch.sid, ch.isSubagent());
    this.root.hidden = false;
  }

  close(): void {
    this.sid = null;
    this.current = null;
    this.root.hidden = true;
    this.setMinimised(false);
  }

  /** Fold the drawer to its header bar (the follow goes on) or open it out again. */
  setMinimised(on: boolean): void {
    this.minimised = on;
    this.root.classList.toggle('min', on);
    this.minButton.textContent = on ? '▢' : '–';
    this.minButton.setAttribute('aria-label', on ? 'Expand' : 'Minimise');
    this.minButton.setAttribute('aria-expanded', String(!on));
    this.minButton.title = on ? 'Show the record' : 'Minimise (keeps following)';
  }

  isOpen(): boolean {
    return this.sid !== null;
  }

  /** Bring the newest entry (what they are asking you) into view and mark it (Walk as Boss: E answer). */
  focusLatest(): void {
    const last = this.list.lastElementChild as HTMLElement | null;
    if (!last) return;
    for (const old of this.list.querySelectorAll('.entry-focus')) old.classList.remove('entry-focus');
    last.classList.add('entry-focus');
    last.tabIndex = -1;
    last.focus({ preventScroll: true });
    last.scrollIntoView({ block: 'nearest' });
  }

  isOpenFor(sid: string): boolean {
    return this.sid === sid;
  }

  /** The name and role line; the project shows only outside stream-safe mode (PPL-01). */
  private heading(safe: boolean): void {
    if (!this.current) return;
    const { title, sub } = drawerHeading(this.current, safe);
    if (this.title.textContent !== title) this.title.textContent = title;
    if (this.sub.textContent !== sub) this.sub.textContent = sub;
    this.showPortrait(portraitUrl(this.current));
  }

  /** The followed person's face, in the header and so on the minimised bar too (cached per look). */
  private showPortrait(url: string | null): void {
    this.portrait.hidden = url === null;
    if (url && this.portrait.getAttribute('src') !== url) this.portrait.src = url;
  }

  /** Redraw when the record changed; keeps the view pinned to the bottom if it was there. */
  refresh(safe: boolean, force = false): void {
    if (!this.sid) return;
    this.heading(safe);
    const version = this.history.version(this.sid);
    if (!force && version === this.shownVersion) return;
    this.shownVersion = version;
    const atBottom = this.list.scrollHeight - this.list.scrollTop - this.list.clientHeight < 40;
    const entries = this.history.list(this.sid);
    const items = entries.map((e) => renderEntry(e, safe));
    if (items.length === 0) items.push(el('li', 'entry entry-event', 'Nothing yet. Activity shows up here as it happens.'));
    this.list.replaceChildren(...items);
    if (atBottom || force) this.list.scrollTop = this.list.scrollHeight;
  }
}
