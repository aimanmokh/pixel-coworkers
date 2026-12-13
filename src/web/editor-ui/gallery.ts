import type { LayoutDoc } from '../../core/layout-doc/types';
import { TEMPLATES, type TemplateId } from '../../core/templates';
import { el, roveFocus } from './dom';
import { openDialog } from './dialog';
import { planThumb } from './plan-thumb';

/**
 * "New layout": a gallery of the templates as little plans, plus "Duplicate current". Picking one
 * replaces the draft in a single undoable step; nothing is saved until Save.
 */

function card(title: string, blurb: string, meta: string, doc: LayoutDoc, onPick: () => void): HTMLButtonElement {
  const b = el('button', { type: 'button', className: 'ed-gallery-card' },
    el('span', { className: 'ed-gallery-art' }, planThumb(doc, 168, 104)),
    el('b', { textContent: title }), el('span', { className: 'ed-gallery-blurb', textContent: blurb }), el('span', { className: 'ed-gallery-meta', textContent: meta }));
  b.addEventListener('click', onPick);
  return b;
}

export function openGallery(host: HTMLElement, current: LayoutDoc, pick: (id: TemplateId | 'copy') => void): void {
  const choose = (id: TemplateId | 'copy'): void => (d.close(), pick(id));
  const cards = [
    ...TEMPLATES.map((t) => card(t.name, t.blurb, t.id === 'blank' ? 'Start from scratch' : `${t.desks} desks`, t.doc(), () => choose(t.id))),
    card('Duplicate current', `A copy of "${current.name}" to change freely.`, `${current.furniture.length} pieces`, current, () => choose('copy')),
  ];
  const grid = el('div', { className: 'ed-gallery', attrs: { role: 'group', 'aria-label': 'Templates' } }, ...cards);
  grid.addEventListener('keydown', (e) => roveFocus(grid, '.ed-gallery-card', e, 'both') && e.preventDefault());
  const d = openDialog(host, {
    title: 'New layout',
    className: 'ed-dialog-wide',
    body: [el('p', { className: 'ed-dialog-text', textContent: 'Start from a template. It replaces the draft (Ctrl+Z brings it back) and is only kept when you Save.' }), grid],
  });
}
