import type { PieceKind } from '../../core/pieces';
import { drawSpriteFit } from '../atlas';
import { el, roveFocus } from './dom';
import { PIECE_MIME, type Catalog, type CatalogEntry } from './host';
import { icon } from './icons';

/**
 * The furniture catalog: search, category tabs, and cards drawn with the office's own sprites.
 * Click (or Enter) arms the furniture tool with a piece; drag a card out onto the office to drop
 * it where you let go. The arrow keys move between cards; the count is announced politely.
 */

export interface CatalogHandlers {
  arm(kind: PieceKind): void;
}

const ALL = '__all';

export class CatalogPanel {
  readonly node: HTMLElement;
  private readonly search: HTMLInputElement;
  private readonly tabs: HTMLElement;
  private readonly grid: HTMLElement;
  private readonly count: HTMLElement;
  private readonly cards = new Map<PieceKind, HTMLButtonElement>();
  private readonly unpainted = new Set<PieceKind>();
  private category = ALL;
  private armed: PieceKind | null = null;

  constructor(private readonly catalog: Catalog, private readonly h: CatalogHandlers) {
    this.search = el('input', { type: 'search', className: 'ed-search-input', placeholder: 'Search furniture', attrs: { 'aria-label': 'Search furniture', 'aria-controls': 'ed-catalog-grid' } });
    this.search.addEventListener('input', () => this.filter());
    this.search.addEventListener('keydown', (e) => e.key === 'ArrowDown' && (e.preventDefault(), this.grid.querySelector<HTMLElement>('.ed-card')?.focus()));
    this.tabs = this.tabRow();
    this.grid = el('div', { className: 'ed-grid', id: 'ed-catalog-grid', attrs: { role: 'group', 'aria-label': 'Furniture' } });
    this.grid.addEventListener('keydown', (e) => roveFocus(this.grid, '.ed-card', e, 'both') && e.preventDefault());
    this.count = el('p', { className: 'ed-count', attrs: { 'aria-live': 'polite' } });
    const search = el('label', { className: 'ed-search' }, icon('search', 14), this.search);
    this.node = el('section', { className: 'ed-panel ed-catalog', attrs: { 'aria-labelledby': 'ed-catalog-title' } },
      el('header', { className: 'ed-panel-head' }, el('h3', { id: 'ed-catalog-title', textContent: 'Furniture' }), this.count), search, this.tabs, this.grid);
    this.filter();
  }

  /** Mark the armed piece; paint any previews whose sprites were not loaded yet. */
  render(armed: PieceKind | null): void {
    if (armed !== this.armed) {
      this.armed = armed;
      for (const [kind, card] of this.cards) card.setAttribute('aria-pressed', String(kind === armed));
    }
    for (const kind of [...this.unpainted]) this.paint(kind);
  }

  focusSearch(): void {
    this.search.focus();
  }

  /** Show what matches some text (a missing station named by an issue) across all categories. */
  find(query: string): void {
    this.search.value = query;
    this.pick(ALL, this.tabs.querySelector<HTMLElement>('.ed-tab')!);
    this.grid.querySelector<HTMLElement>('.ed-card')?.focus();
  }

  private tabRow(): HTMLElement {
    const row = el('div', { className: 'ed-tabs', attrs: { role: 'tablist', 'aria-label': 'Furniture categories' } });
    for (const c of [{ id: ALL, label: 'All' }, ...this.catalog.categories]) {
      const tab = el('button', { type: 'button', className: 'ed-tab', textContent: c.label, attrs: { role: 'tab', 'aria-selected': String(c.id === this.category), 'aria-controls': 'ed-catalog-grid' } });
      tab.tabIndex = c.id === this.category ? 0 : -1;
      tab.addEventListener('click', () => this.pick(c.id, tab));
      row.append(tab);
    }
    row.addEventListener('keydown', (e) => {
      if (!roveFocus(row, '.ed-tab', e, 'x')) return;
      e.preventDefault();
      (document.activeElement as HTMLElement).click();
    });
    return row;
  }

  private pick(category: string, tab: HTMLElement): void {
    this.category = category;
    for (const t of this.tabs.querySelectorAll<HTMLElement>('.ed-tab')) {
      t.setAttribute('aria-selected', String(t === tab));
      t.tabIndex = t === tab ? 0 : -1;
    }
    this.filter();
  }

  private filter(): void {
    const query = this.search.value.trim();
    const found = this.catalog.search(query, this.category === ALL ? null : this.category);
    this.grid.replaceChildren(...found.map((e) => this.card(e)));
    if (found.length === 0) this.grid.append(el('p', { className: 'ed-empty', textContent: `Nothing matches "${query}". Try desk, plant or coffee.` }));
    this.count.textContent = `${found.length} piece${found.length === 1 ? '' : 's'}`;
    for (const [i, card] of [...this.grid.querySelectorAll<HTMLElement>('.ed-card')].entries()) card.tabIndex = i === 0 ? 0 : -1;
  }

  private card(e: CatalogEntry): HTMLButtonElement {
    const known = this.cards.get(e.kind);
    if (known) return known;
    const art = el('canvas', { width: 56, height: 44, className: 'ed-card-art', attrs: { 'aria-hidden': 'true' } });
    const card = el('button', { type: 'button', className: 'ed-card', draggable: true, title: `${e.label}: ${e.hint} Click to place, or drag onto the office.`, attrs: { 'aria-pressed': 'false', 'data-kind': e.kind } }, art, el('span', { className: 'ed-card-label', textContent: e.label }));
    card.addEventListener('click', () => this.h.arm(e.kind));
    card.addEventListener('dragstart', (ev) => {
      ev.dataTransfer?.setData(PIECE_MIME, e.kind);
      if (ev.dataTransfer) ev.dataTransfer.effectAllowed = 'copy';
      card.classList.add('ed-dragging');
    });
    card.addEventListener('dragend', () => card.classList.remove('ed-dragging'));
    this.cards.set(e.kind, card);
    this.unpainted.add(e.kind);
    this.paint(e.kind);
    return card;
  }

  private paint(kind: PieceKind): void {
    const art = this.cards.get(kind)?.querySelector('canvas');
    const ctx = art?.getContext('2d');
    if (!art || !ctx) return;
    ctx.imageSmoothingEnabled = false;
    if (drawSpriteFit(ctx, this.catalog.entry(kind).sprite, art.width, art.height)) this.unpainted.delete(kind);
  }
}
