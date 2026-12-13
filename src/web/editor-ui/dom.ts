/**
 * Small DOM helpers for the editor chrome: elements with properties and children, buttons with a
 * label and a key hint, and focus handling for the dialogs (trap Tab inside, give focus back).
 */

type Kid = Node | string | null | undefined | false;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { readonly attrs?: Readonly<Record<string, string>> } = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const { attrs, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  for (const [k, v] of Object.entries(attrs ?? {})) node.setAttribute(k, v);
  node.append(...kids.filter((k): k is Node | string => k !== null && k !== undefined && k !== false));
  return node;
}

export function button(label: string, onClick: () => void, props: Partial<HTMLButtonElement> & { readonly attrs?: Readonly<Record<string, string>> } = {}, ...kids: Kid[]): HTMLButtonElement {
  const b = el('button', { type: 'button', className: 'ed-btn', ...props }, ...(kids.length > 0 ? kids : [label]));
  if (kids.length > 0 && !props.attrs?.['aria-label']) b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
  return b;
}

/** A keyboard key cap: <kbd>. */
export const kbd = (text: string): HTMLElement => el('kbd', { className: 'ed-kbd', textContent: text });

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => !n.closest('[hidden]'));
}

/** Keep Tab and Shift+Tab inside `root` (a modal dialog); `items` are its Tab stops, in order. */
export function trapTab(root: HTMLElement, e: KeyboardEvent, items: readonly HTMLElement[] = focusables(root)): void {
  if (e.key !== 'Tab') return;
  if (items.length === 0) return;
  const first = items[0]!;
  const last = items.at(-1)!;
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

/** Roving focus along a row or column of buttons: arrows, Home and End move between them. */
export function roveFocus(root: HTMLElement, selector: string, e: KeyboardEvent, axis: 'x' | 'y' | 'both'): boolean {
  const items = [...root.querySelectorAll<HTMLElement>(selector)].filter((n) => !n.hidden);
  const at = items.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return false;
  const back = (axis !== 'y' && e.key === 'ArrowLeft') || (axis !== 'x' && e.key === 'ArrowUp');
  const fwd = (axis !== 'y' && e.key === 'ArrowRight') || (axis !== 'x' && e.key === 'ArrowDown');
  const to = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : back ? at - 1 : fwd ? at + 1 : -2;
  if (to === -2) return false;
  items[(to + items.length) % items.length]!.focus();
  return true;
}

export function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"]') !== null;
}
