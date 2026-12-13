import type { LayoutDoc } from '../../core/layout-doc/types';
import { TEMPLATES, type Template, type TemplateId } from '../../core/templates';
import { gridMove, columnsOf } from './catalog-keys';
import { el } from './dom';
import { openDialog } from './dialog';
import { planThumb, thumbScale } from './plan-thumb';

/**
 * "New layout": a gallery of the templates as little plans, plus "Duplicate current". Picking one
 * replaces the draft in a single undoable step; nothing is saved until Save.
 */

export interface CardExtra {
  readonly badge?: string;
  /** The thumbnail's largest size, CSS px. */
  readonly thumb?: readonly [number, number];
  /** Pixels per tile shared by every card of the gallery (thumbScale), so the buildings' sizes compare. */
  readonly scale?: number;
}

export const THUMB: readonly [number, number] = [168, 104];

/** One template card: the plan thumbnail, name, blurb and a meta line (shared with the first-run welcome). */
export function galleryCard(title: string, blurb: string, meta: string, doc: LayoutDoc, onPick: () => void, extra: CardExtra = {}): HTMLButtonElement {
  const { badge, thumb = THUMB, scale } = extra;
  const b = el('button', { type: 'button', className: 'ed-gallery-card' },
    el('span', { className: 'ed-gallery-art' }, planThumb(doc, thumb[0], thumb[1], scale ?? thumbScale([doc], thumb[0], thumb[1]))),
    el('b', { textContent: title }, badge ? el('span', { className: 'ed-gallery-badge', textContent: badge }) : null),
    el('span', { className: 'ed-gallery-blurb', textContent: blurb }), el('span', { className: 'ed-gallery-meta', textContent: meta }));
  b.addEventListener('click', onPick);
  return b;
}

/** The card's meta line for a template. */
export function templateMeta(t: Template): string {
  return t.id === 'blank' ? 'Start from scratch' : `${t.desks} desks`;
}

/** Where focus goes from card `at` of `count`, `cols` to a row: up and down move a row, left and right a card, nothing wraps (QA-46). */
export function galleryMove(at: number, count: number, cols: number, key: string): number | null {
  const to = gridMove(at, count, cols, key);
  return to === 'search' ? at : to;
}

/** A grid of cards with arrow-key focus between them, row by row as laid out. */
export function galleryGrid(label: string, cards: readonly HTMLButtonElement[]): HTMLElement {
  const grid = el('div', { className: 'ed-gallery', attrs: { role: 'group', 'aria-label': label } }, ...cards);
  grid.addEventListener('keydown', (e) => {
    const at = cards.indexOf(document.activeElement as HTMLButtonElement);
    const to = at < 0 ? null : galleryMove(at, cards.length, columnsOf(cards), e.key);
    if (to === null) return;
    e.preventDefault();
    cards[to]!.focus();
  });
  return grid;
}

export function openGallery(host: HTMLElement, current: LayoutDoc, pick: (id: TemplateId | 'copy') => void): void {
  const choose = (id: TemplateId | 'copy'): void => (d.close(), pick(id));
  const scale = thumbScale([...TEMPLATES.map((t) => t.doc()), current], THUMB[0], THUMB[1]);
  const cards = [
    ...TEMPLATES.map((t) => galleryCard(t.name, t.blurb, templateMeta(t), t.doc(), () => choose(t.id), { scale })),
    galleryCard('Duplicate current', `A copy of "${current.name}" to change freely.`, `${current.furniture.length} pieces`, current, () => choose('copy'), { scale }),
  ];
  const grid = galleryGrid('Templates', cards);
  const d = openDialog(host, {
    title: 'New layout',
    className: 'ed-dialog-wide',
    body: [el('p', { className: 'ed-dialog-text', textContent: 'Start from a template. It replaces the draft (Ctrl+Z brings it back) and is only kept when you Save.' }), grid],
  });
}
