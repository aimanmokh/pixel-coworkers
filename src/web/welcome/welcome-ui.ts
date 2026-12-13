import { templateById, type TemplateId } from '../../core/templates';
import { button, el, focusables, kbd, roveFocus, trapTab } from '../editor-ui/dom';
import { galleryCard, galleryGrid, templateMeta } from '../editor-ui/gallery';
import { OFFICE_CHOICES, QUICK_KEYS, type WelcomeStep } from './welcome-state';
import '../editor-ui/editor-ui.css';
import './welcome.css';

/**
 * The first-run welcome as a modal over the live office: Welcome, Choose your office (the "New
 * layout" gallery's cards; hover or focus previews one, a click applies it) and Quick start. Skip
 * and "Don't show this again" are always there; Esc skips. The page's own keys never see a key
 * while it is open: wire.ts routes every keydown here first (Tab stays inside, arrows move between
 * the cards).
 */

export interface WelcomeUiDeps {
  readonly steps: readonly WelcomeStep[];
  /** Apply a card; resolves to an error sentence, or null when it worked. */
  choose(id: TemplateId): Promise<string | null>;
  /** Show a template live behind the dialog (null: back to the saved office). */
  preview(id: TemplateId | null): void;
  /** It closed: `finished` after Start or a choice, `remember` is the checkbox. */
  closed(o: { readonly finished: boolean; readonly remember: boolean; readonly blank: boolean }): void;
}

const TITLES: Readonly<Record<WelcomeStep, string>> = { intro: 'Welcome to Bullpen', office: 'Choose your office', keys: 'Quick start' };

export class WelcomeDialog {
  readonly node: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly remember = el('input', { type: 'checkbox', checked: true, className: 'wl-check', id: 'wl-remember' });
  private readonly back: HTMLElement | null;
  private step = 0;
  private busy = false;

  constructor(private readonly d: WelcomeUiDeps) {
    this.back = document.activeElement as HTMLElement | null;
    this.panel = el('div', { className: 'ed-dialog wl-dialog', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'wl-title', 'aria-describedby': 'wl-text' } });
    this.node = el('div', { className: 'ed-root wl-root' }, el('div', { className: 'wl-scrim' }, this.panel));
    document.body.append(this.node);
    this.render();
  }

  /** Every keydown while open (the page's handlers are skipped). */
  key(e: KeyboardEvent): void {
    if (!this.panel.contains(document.activeElement)) this.focusFirst();
    if (e.key === 'Escape') return e.preventDefault(), this.close(false, false);
    const grid = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('.ed-gallery');
    if (grid && roveFocus(grid, '.ed-gallery-card', e, 'both')) return void e.preventDefault();
    trapTab(this.panel, e);
  }

  close(finished: boolean, blank: boolean): void {
    if (!this.node.isConnected) return;
    this.d.preview(null);
    this.node.remove();
    if (this.back?.isConnected) this.back.focus();
    this.d.closed({ finished, remember: this.remember.checked, blank });
  }

  private go(by: number): void {
    this.d.preview(null);
    this.step = Math.max(0, Math.min(this.d.steps.length - 1, this.step + by));
    this.render();
  }

  private render(): void {
    const kind = this.d.steps[this.step]!;
    const last = this.step === this.d.steps.length - 1;
    const next = button(last ? 'Start' : 'Next', () => (last ? this.close(true, false) : this.go(1)), { className: 'ed-btn ed-primary' });
    this.panel.classList.toggle('wl-wide', kind === 'office');
    this.panel.replaceChildren(
      el('header', { className: 'wl-head' },
        el('p', { className: 'wl-step', textContent: `${this.step + 1} of ${this.d.steps.length}` }),
        el('h2', { id: 'wl-title', textContent: TITLES[kind] })),
      el('div', { className: 'ed-dialog-body wl-body' }, ...this.body(kind)),
      this.footer(next),
    );
    (kind === 'office' ? this.panel.querySelector<HTMLElement>('.ed-gallery-card') : next)?.focus();
  }

  private footer(next: HTMLButtonElement): HTMLElement {
    const label = el('label', { className: 'wl-remember', htmlFor: 'wl-remember' }, this.remember, el('span', { textContent: 'Don\'t show this again' }));
    const back = this.step > 0 ? button('Back', () => this.go(-1)) : null;
    return el('footer', { className: 'wl-foot' }, label,
      el('div', { className: 'ed-dialog-actions' }, button('Skip', () => this.close(false, false), { className: 'ed-btn ed-quiet' }), back, next));
  }

  private body(kind: WelcomeStep): HTMLElement[] {
    if (kind === 'intro') return [el('p', { id: 'wl-text', className: 'wl-lead', textContent: 'Your Claude Code sessions, as coworkers in a living pixel office.' })];
    if (kind === 'office') return this.officeBody();
    return [el('p', { id: 'wl-text', className: 'ed-dialog-text', textContent: 'A few keys to get around. Press ? in the office editor for all of its shortcuts.' }), quickKeys()];
  }

  private officeBody(): HTMLElement[] {
    const status = el('p', { className: 'wl-status', attrs: { role: 'status', 'aria-live': 'polite' } });
    const cards = OFFICE_CHOICES.map((c) => this.card(c.id, c.recommended, status));
    const grid = galleryGrid('Offices', cards);
    grid.addEventListener('mouseleave', () => this.d.preview(null));
    return [el('p', { id: 'wl-text', className: 'ed-dialog-text', textContent: 'Pick the office your agents work in. Point at one to see it behind this window.' }), grid,
      el('p', { className: 'ed-dialog-note', textContent: 'You can change it anytime in the office editor.' }), status];
  }

  private card(id: TemplateId, recommended: boolean, status: HTMLElement): HTMLButtonElement {
    const t = templateById(id)!;
    const blurb = id === 'blank' ? 'An empty building. Opens the office editor to build it your way.' : t.blurb;
    const c = galleryCard(t.name, blurb, templateMeta(t), t.doc(), () => void this.pick(id, status), recommended ? 'Recommended' : undefined);
    const show = (): void => this.d.preview(id === 'blank' ? null : id);
    c.addEventListener('mouseenter', show);
    c.addEventListener('focus', show);
    return c;
  }

  private async pick(id: TemplateId, status: HTMLElement): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    status.textContent = 'Setting up your office…';
    const error = await this.d.choose(id);
    this.busy = false;
    if (error) return void (status.textContent = error);
    if (id === 'blank') return this.close(true, true);
    this.go(1);
  }

  private focusFirst(): void {
    focusables(this.panel)[0]?.focus();
  }
}

function quickKeys(): HTMLElement {
  const rows = QUICK_KEYS.map((k) => el('tr', {}, el('th', { scope: 'row' }, kbd(k.keys)), el('td', { textContent: k.what })));
  return el('table', { className: 'wl-keys' }, el('caption', { className: 'wl-sr', textContent: 'Keys and what they do' }), el('tbody', {}, ...rows));
}
