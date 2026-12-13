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

/**
 * Where roving focus goes from item `at` on `key`: the next enabled item that way (wrapping),
 * the first or last enabled one for Home and End, or null for a key off the axis.
 */
export function roveTarget(enabled: readonly boolean[], at: number, key: string, axis: 'x' | 'y' | 'both'): number | null {
  const back = (axis !== 'y' && key === 'ArrowLeft') || (axis !== 'x' && key === 'ArrowUp');
  const fwd = (axis !== 'y' && key === 'ArrowRight') || (axis !== 'x' && key === 'ArrowDown');
  const n = enabled.length;
  const [from, step] = key === 'Home' ? [-1, 1] : key === 'End' ? [n, -1] : back ? [at, -1] : fwd ? [at, 1] : [0, 0];
  if (step === 0) return null;
  for (let i = 1; i <= n; i++) {
    const to = (((from + step * i) % n) + n) % n;
    if (enabled[to]) return to;
  }
  return null;
}

/** Roving focus along a row or column of buttons: arrows, Home and End move between them, past disabled ones. */
export function roveFocus(root: HTMLElement, selector: string, e: KeyboardEvent, axis: 'x' | 'y' | 'both'): boolean {
  const items = [...root.querySelectorAll<HTMLElement>(selector)].filter((n) => !n.hidden);
  const at = items.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return false;
  const to = roveTarget(items.map((n) => !(n as HTMLButtonElement).disabled), at, e.key, axis);
  if (to === null) return false;
  items[to]!.focus();
  return true;
}

export function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"]') !== null;
}
