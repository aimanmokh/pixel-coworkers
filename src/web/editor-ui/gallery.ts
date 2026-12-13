import type { LayoutDoc } from '../../core/layout-doc/types';
import { TEMPLATES, type Template, type TemplateId } from '../../core/templates';
import { el, roveFocus } from './dom';
import { openDialog } from './dialog';
import { planThumb } from './plan-thumb';

/**
 * "New layout": a gallery of the templates as little plans, plus "Duplicate current". Picking one
 * replaces the draft in a single undoable step; nothing is saved until Save.
 */

/** One template card: the plan thumbnail, name, blurb and a meta line (shared with the first-run welcome). */
export function galleryCard(title: string, blurb: string, meta: string, doc: LayoutDoc, onPick: () => void, extra: { readonly badge?: string; readonly thumb?: readonly [number, number] } = {}): HTMLButtonElement {
  const { badge, thumb = [168, 104] } = extra;
  const b = el('button', { type: 'button', className: 'ed-gallery-card' },
    el('span', { className: 'ed-gallery-art' }, planThumb(doc, thumb[0], thumb[1])),
    el('b', { textContent: title }, badge ? el('span', { className: 'ed-gallery-badge', textContent: badge }) : null),
    el('span', { className: 'ed-gallery-blurb', textContent: blurb }), el('span', { className: 'ed-gallery-meta', textContent: meta }));
  b.addEventListener('click', onPick);
  return b;
}

/** The card's meta line for a template. */
export function templateMeta(t: Template): string {
  return t.id === 'blank' ? 'Start from scratch' : `${t.desks} desks`;
}

/** A grid of cards with arrow-key focus between them. */
export function galleryGrid(label: string, cards: readonly HTMLButtonElement[]): HTMLElement {
  const grid = el('div', { className: 'ed-gallery', attrs: { role: 'group', 'aria-label': label } }, ...cards);
  grid.addEventListener('keydown', (e) => roveFocus(grid, '.ed-gallery-card', e, 'both') && e.preventDefault());
  return grid;
}

export function openGallery(host: HTMLElement, current: LayoutDoc, pick: (id: TemplateId | 'copy') => void): void {
  const choose = (id: TemplateId | 'copy'): void => (d.close(), pick(id));
  const cards = [
    ...TEMPLATES.map((t) => galleryCard(t.name, t.blurb, templateMeta(t), t.doc(), () => choose(t.id))),
    galleryCard('Duplicate current', `A copy of "${current.name}" to change freely.`, `${current.furniture.length} pieces`, current, () => choose('copy')),
  ];
  const grid = galleryGrid('Templates', cards);
  const d = openDialog(host, {
    title: 'New layout',
    className: 'ed-dialog-wide',
    body: [el('p', { className: 'ed-dialog-text', textContent: 'Start from a template. It replaces the draft (Ctrl+Z brings it back) and is only kept when you Save.' }), grid],
  });
}
