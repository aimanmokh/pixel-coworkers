import { el, focusables, roveFocus } from './dom';

/**
 * A menu-like popover under a button (the project switcher, New, File): the button says whether
 * it is open, the arrows move between items, Esc or a click outside closes it and focus goes
 * back to the button.
 */

export interface Popover {
  readonly node: HTMLElement;
  open(): void;
  close(focusButton?: boolean): void;
  isOpen(): boolean;
}

export function popover(trigger: HTMLButtonElement, label: string, fill: (pop: Popover) => HTMLElement[], className = ''): Popover {
  const node = el('div', { className: `ed-pop ${className}`, hidden: true, attrs: { role: 'group', 'aria-label': label } });
  trigger.setAttribute('aria-haspopup', 'true');
  trigger.setAttribute('aria-expanded', 'false');
  const outside = (e: PointerEvent): void => {
    if (!node.contains(e.target as Node) && !trigger.contains(e.target as Node)) pop.close(false);
  };
  const pop: Popover = {
    node,
    isOpen: () => !node.hidden,
    open() {
      node.replaceChildren(...fill(pop));
      node.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      document.addEventListener('pointerdown', outside, true);
      (node.querySelector<HTMLElement>('[aria-current="true"], [aria-pressed="true"]') ?? focusables(node)[0])?.focus();
    },
    close(focusButton = true) {
      if (node.hidden) return;
      // A pick inside the menu hides the focused item: give focus back to the button, not the page
      const inside = node.contains(document.activeElement);
      node.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', outside, true);
      if (focusButton || inside) trigger.focus();
    },
  };
  trigger.addEventListener('click', () => (pop.isOpen() ? pop.close() : pop.open()));
  // Tab out of the menu closes it, so Esc afterwards does not reach past it
  node.addEventListener('focusout', (e) => {
    const to = e.relatedTarget as Node | null;
    if (to && !node.contains(to) && !trigger.contains(to)) pop.close(false);
  });
  node.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') return e.preventDefault(), e.stopPropagation(), pop.close();
    if (roveFocus(node, '.ed-menu-item', e, 'y')) e.preventDefault();
  });
  return pop;
}

/** One item of a popover menu. */
export function menuItem(text: string, note: string | null, onClick: () => void, props: { danger?: boolean; current?: boolean; disabled?: boolean } = {}): HTMLButtonElement {
  const b = el('button', { type: 'button', className: `ed-menu-item${props.danger ? ' ed-danger' : ''}`, disabled: props.disabled === true }, el('span', { className: 'ed-menu-text', textContent: text }), note ? el('span', { className: 'ed-menu-note', textContent: note }) : null);
  if (props.current) b.setAttribute('aria-current', 'true');
  b.addEventListener('click', onClick);
  return b;
}
