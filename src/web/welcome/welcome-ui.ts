import type { TemplateId } from '../../core/templates';
import { button, el, focusables, kbd, roveFocus, trapTab } from '../editor-ui/dom';
import { icon } from '../editor-ui/icons';
import { frameOverStage } from './welcome-frame';
import { officeStep, type OfficeStep } from './welcome-office';
import { QUICK_KEYS, type QuickKey, type WelcomeStep } from './welcome-state';
import '../editor-ui/editor-ui.css';
import './welcome.css';

/**
 * The first-run welcome as a modal over the live office: Welcome, Choose your office (see
 * welcome-office.ts) and Quick start. The close button, Skip and Esc end it early; "Don't show this
 * again" counts however it ends. The page's own keys never see a key while it is open: the wire
 * routes every keydown here first (Tab stays inside, arrows move between the cards).
 */

export interface WelcomeUiDeps {
  readonly steps: readonly WelcomeStep[];
  /** Apply a card; resolves to an error sentence, or null when it worked. */
  choose(id: TemplateId): Promise<string | null>;
  /** Show a template live behind the dialog (null: back to the saved office). */
  preview(id: TemplateId | null): void;
  /** It closed: `remember` is the checkbox, `blank` that Blank was chosen (open the editor on it). */
  closed(o: { readonly remember: boolean; readonly blank: boolean }): void;
}

const TITLES: Readonly<Record<WelcomeStep, string>> = { intro: 'Welcome to Pixel Coworkers', office: 'Choose your office', keys: 'Quick start' };

export class WelcomeDialog {
  readonly node: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly remember = el('input', { type: 'checkbox', checked: true, className: 'wl-check', id: 'wl-remember' });
  private readonly back: HTMLElement | null;
  private readonly unframe: () => void;
  private step = 0;
  private busy = false;
  private chosen: TemplateId = 'bullpen';
  private office: OfficeStep | null = null;

  constructor(private readonly d: WelcomeUiDeps) {
    this.back = document.activeElement as HTMLElement | null;
    this.panel = el('div', { className: 'ed-dialog wl-dialog', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'wl-title', 'aria-describedby': 'wl-text' } });
    const frame = el('div', { className: 'wl-frame' }, this.panel);
    const scrim = el('div', { className: 'wl-scrim' }, frame);
    scrim.addEventListener('mousedown', (e) => !this.panel.contains(e.target as Node) && e.preventDefault());
    this.node = el('div', { className: 'ed-root wl-root' }, scrim);
    document.body.append(this.node);
    this.unframe = frameOverStage(frame, this.panel);
    this.render();
  }

  /** Every keydown while open (the page's handlers are skipped). */
  key(e: KeyboardEvent): void {
    if (!this.panel.contains(document.activeElement)) {
      this.focusFirst();
      if (e.key === 'Tab') return void e.preventDefault();
    }
    if (e.key === 'Escape') return e.preventDefault(), this.close();
    const grid = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('.ed-gallery');
    if (grid && roveFocus(grid, '.ed-gallery-card', e, 'both')) return void e.preventDefault();
    trapTab(this.panel, e, this.tabStops());
  }

  /** Close it; `quiet` (another office page closed its own) reports nothing. */
  close(quiet = false): void {
    if (!this.node.isConnected) return;
    this.d.preview(null);
    this.unframe();
    this.node.remove();
    if (this.back?.isConnected) this.back.focus();
    if (!quiet) this.d.closed({ remember: this.remember.checked, blank: this.chosen === 'blank' });
  }

  private go(by: number): void {
    this.d.preview(null);
    this.step = Math.max(0, Math.min(this.d.steps.length - 1, this.step + by));
    this.render();
  }

  private render(): void {
    const kind = this.d.steps[this.step]!;
    const last = this.step === this.d.steps.length - 1;
    const next = button(last ? 'Start' : 'Next', () => this.next(last), { className: 'ed-btn ed-primary' });
    this.office = kind === 'office' ? officeStep({ selected: this.chosen, preview: (id) => this.d.preview(id), pick: (id) => void this.pick(id) }) : null;
    this.node.classList.toggle('wl-on-office', kind === 'office');
    this.panel.replaceChildren(this.header(kind), el('div', { className: 'ed-dialog-body wl-body' }, ...this.body(kind)), this.footer(next, last));
    if (this.office) this.office.focus();
    else next.focus();
  }

  private next(last: boolean): void {
    if (last) return this.close();
    if (this.office) return void this.pick(this.office.selected());
    this.go(1);
  }

  private header(kind: WelcomeStep): HTMLElement {
    const x = button('Close', () => this.close(), { className: 'ed-btn ed-icon-btn ed-dialog-x', title: 'Close (Esc)' }, icon('close', 14));
    return el('header', { className: 'wl-head' },
      el('div', {}, el('p', { className: 'wl-step', textContent: `${this.step + 1} of ${this.d.steps.length}` }), el('h2', { id: 'wl-title', textContent: TITLES[kind] })), x);
  }

  private footer(next: HTMLButtonElement, last: boolean): HTMLElement {
    const label = el('label', { className: 'wl-remember', htmlFor: 'wl-remember' }, this.remember, el('span', { textContent: 'Don\'t show this again' }));
    const skip = last ? null : button('Skip', () => this.close(), { className: 'ed-btn ed-quiet' });
    const back = this.step > 0 ? button('Back', () => this.go(-1)) : null;
    return el('footer', { className: 'wl-foot' }, label, el('div', { className: 'ed-dialog-actions' }, skip, back, next));
  }

  private body(kind: WelcomeStep): HTMLElement[] {
    if (kind === 'intro') return [el('p', { id: 'wl-text', className: 'wl-lead', textContent: 'Your Claude Code sessions, as coworkers in a living pixel office.' })];
    if (this.office) return this.office.nodes;
    return [el('p', { id: 'wl-text', className: 'ed-dialog-text', textContent: 'A few keys to get around. Press ? in the office editor for all of its shortcuts.' }), quickKeys()];
  }

  private async pick(id: TemplateId): Promise<void> {
    const office = this.office;
    if (this.busy || !office) return;
    this.busy = true;
    office.status.textContent = 'Setting up your office…';
    const error = await this.d.choose(id);
    this.busy = false;
    if (error) {
      office.status.textContent = error;
      return this.d.preview(null);
    }
    this.chosen = id;
    this.go(1);
  }

  private tabStops(): HTMLElement[] {
    return focusables(this.panel).filter((n) => n.tabIndex >= 0);
  }

  private focusFirst(): void {
    this.tabStops()[0]?.focus();
  }
}

function keyCell(k: QuickKey): HTMLElement {
  if (k.kind === 'key') return kbd(k.keys);
  return el('span', { className: k.kind === 'button' ? 'wl-chip' : 'wl-action', textContent: k.keys });
}

function quickKeys(): HTMLElement {
  const rows = QUICK_KEYS.map((k) => el('tr', {}, el('th', { scope: 'row' }, keyCell(k)), el('td', { textContent: k.what })));
  return el('table', { className: 'wl-keys' }, el('caption', { className: 'wl-sr', textContent: 'Keys and what they do' }), el('tbody', {}, ...rows));
}
