import { button, el, trapTab } from './dom';

/**
 * The first-run tour: five short steps, each pointing at one part of the editor with a spotlight
 * ring. Back, Next and Skip; Esc skips; focus moves into the card and back where it was after.
 * It runs once (the page remembers), and the ? sheet says how to see the shortcuts again.
 */

export interface TourStep {
  readonly title: string;
  readonly text: string;
  /** CSS selector inside the editor root; none = centred. */
  readonly target: string | null;
}

export const TOUR_STEPS: readonly TourStep[] = [
  { title: 'Welcome to the office editor', text: 'Build the office your agents work in. Everything you change is a draft, kept on this computer, until you Save. The agents carry on meanwhile.', target: null },
  { title: 'Tools', text: 'Select and move things, draw the building, rooms and walls, cut doorways, paint floors. Every tool has a key: V selects, P places furniture.', target: '.ed-toolbar' },
  { title: 'Furniture', text: 'Search the catalog or pick a category, then click a piece and click the floor, or drag it straight onto the office. R turns it.', target: '.ed-catalog' },
  { title: 'Problems', text: 'This list says what keeps the office from working: a missing station, a blocked chair. Click one to see where it is.', target: '.ed-issues' },
  { title: 'One office per project', text: 'Each project keeps its own layout. Start from a template, Try it to let the agents use your draft, and Save when it works. Press ? for every shortcut.', target: '.ed-manager' },
];

export class Tour {
  private card: HTMLElement | null = null;
  private ring: HTMLElement | null = null;
  private step = 0;
  private back: HTMLElement | null = null;

  constructor(private readonly root: HTMLElement, private readonly done: () => void) {}

  isOpen(): boolean {
    return this.card !== null;
  }

  start(): void {
    this.back = document.activeElement as HTMLElement | null;
    this.step = 0;
    this.show();
  }

  stop(): void {
    this.card?.remove();
    this.ring?.remove();
    this.card = this.ring = null;
    this.done();
    if (this.back?.isConnected) this.back.focus();
  }

  private go(by: number): void {
    this.step += by;
    if (this.step >= TOUR_STEPS.length) return this.stop();
    this.show();
  }

  private show(): void {
    const s = TOUR_STEPS[this.step]!;
    const last = this.step === TOUR_STEPS.length - 1;
    const next = button(last ? 'Start editing' : 'Next', () => this.go(1), { className: 'ed-btn ed-primary' });
    const card = el('div', { className: 'ed-tour', attrs: { role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'ed-tour-title', 'aria-describedby': 'ed-tour-text' } },
      el('p', { className: 'ed-tour-step', textContent: `${this.step + 1} of ${TOUR_STEPS.length}` }),
      el('h2', { id: 'ed-tour-title', textContent: s.title }), el('p', { id: 'ed-tour-text', textContent: s.text }),
      el('div', { className: 'ed-tour-dots', attrs: { 'aria-hidden': 'true' } }, ...TOUR_STEPS.map((_, i) => el('span', { className: i === this.step ? 'on' : '' }))),
      el('div', { className: 'ed-dialog-actions' }, button('Skip tour', () => this.stop(), { className: 'ed-btn ed-quiet' }), this.step > 0 ? button('Back', () => this.go(-1)) : null, next));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') return e.preventDefault(), e.stopPropagation(), this.stop();
      trapTab(card, e);
    });
    this.card?.remove();
    this.ring?.remove();
    this.card = card;
    this.ring = this.place(card, s.target);
    this.root.append(...(this.ring ? [this.ring] : []), card);
    keepInside(card, this.root, this.ring);
    next.focus({ preventScroll: true });
  }

  /** Put the card beside its target (or in the middle) and return the spotlight ring. */
  private place(card: HTMLElement, selector: string | null): HTMLElement | null {
    const target = selector ? this.root.querySelector<HTMLElement>(selector) : null;
    if (!target) return card.classList.add('ed-tour-centre'), el('div', { className: 'ed-tour-dim', attrs: { 'aria-hidden': 'true' } });
    const r = target.getBoundingClientRect();
    const box = this.root.getBoundingClientRect();
    const x = r.left - box.left;
    const y = r.top - box.top;
    const ring = el('div', { className: 'ed-tour-ring', attrs: { 'aria-hidden': 'true' } });
    Object.assign(ring.style, { left: `${x - 4}px`, top: `${y - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 8}px` });
    if (r.width > box.width / 2) {
      Object.assign(card.style, { left: `${Math.max(12, x + 12)}px`, top: `${y + r.height + 14}px` });
      return ring;
    }
    const right = x + r.width + 16 + 320 < box.width;
    const left = right ? x + r.width + 16 : Math.max(12, x - 336);
    Object.assign(card.style, { left: `${left}px`, top: `${Math.min(Math.max(12, y), box.height - 260)}px` });
    return ring;
  }
}

/**
 * A card that runs past the bottom of the editor (its height is only known once drawn) goes above
 * its spotlight instead, or is lifted just enough when there is no room there either.
 */
function keepInside(card: HTMLElement, root: HTMLElement, ring: HTMLElement | null): void {
  if (card.classList.contains('ed-tour-centre')) return;
  const over = card.getBoundingClientRect().bottom - root.getBoundingClientRect().bottom + 12;
  if (over <= 0) return;
  const above = ring ? ring.offsetTop - card.offsetHeight - 10 : -1;
  card.style.top = `${above >= 12 ? above : Math.max(12, card.offsetTop - over)}px`;
}
