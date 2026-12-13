import { templateById, type TemplateId } from '../../core/templates';
import { el } from '../editor-ui/dom';
import { galleryCard, galleryGrid, templateMeta } from '../editor-ui/gallery';
import { thumbScale } from '../editor-ui/plan-thumb';
import { OFFICE_CHOICES } from './welcome-state';

/**
 * The welcome's "Choose your office" step: the New layout gallery's cards as a radio group. Arrow
 * keys move the selection (and preview it), pointing at a card previews it without selecting, a
 * click or Enter applies it, and Next applies the selected one. Selected and hovered look different.
 */

export interface OfficeStepDeps {
  readonly selected: TemplateId;
  preview(id: TemplateId | null): void;
  pick(id: TemplateId): void;
}

export interface OfficeStep {
  readonly nodes: HTMLElement[];
  readonly status: HTMLElement;
  selected(): TemplateId;
  focus(): void;
}

const THUMB: readonly [number, number] = [132, 76];
const BLANK_BLURB = 'An empty building. Opens the office editor to build it your way.';

export function officeStep(d: OfficeStepDeps): OfficeStep {
  let selected = d.selected;
  const status = el('p', { className: 'wl-status', attrs: { role: 'status', 'aria-live': 'polite' } });
  const cards = new Map<TemplateId, HTMLButtonElement>();
  const select = (id: TemplateId): void => {
    selected = id;
    for (const [cid, c] of cards) {
      c.setAttribute('aria-checked', String(cid === id));
      c.tabIndex = cid === id ? 0 : -1;
    }
  };
  const scale = thumbScale(OFFICE_CHOICES.map(({ id }) => templateById(id)!.doc()), THUMB[0], THUMB[1]);
  for (const { id, recommended } of OFFICE_CHOICES) {
    const t = templateById(id)!;
    const c = galleryCard(t.name, id === 'blank' ? BLANK_BLURB : t.blurb, templateMeta(t), t.doc(), () => (select(id), d.pick(id)), { badge: recommended ? 'Recommended' : undefined, thumb: THUMB, scale });
    c.setAttribute('role', 'radio');
    c.addEventListener('mouseenter', () => d.preview(id));
    c.addEventListener('focus', () => (select(id), d.preview(id)));
    cards.set(id, c);
  }
  const grid = galleryGrid('Offices', [...cards.values()]);
  grid.setAttribute('role', 'radiogroup');
  grid.addEventListener('mouseleave', () => d.preview(selected));
  select(selected);
  const text = el('p', { id: 'wl-text', className: 'ed-dialog-text', textContent: 'Pick the office your agents work in. Point at one to see it above this window; you can change it anytime in the office editor.' });
  return { nodes: [text, grid, status], status, selected: () => selected, focus: () => cards.get(selected)?.focus() };
}
