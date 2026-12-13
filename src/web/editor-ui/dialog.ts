import { button, el, focusables, trapTab } from './dom';
import { icon } from './icons';

/**
 * A modal dialog in the editor's pixel style: a titled panel over a dimmed stage, focus moved
 * inside and kept there (Tab wraps), Esc or the close button dismisses it, and focus goes back to
 * whatever opened it. One at a time; opening another closes the first.
 */

export interface DialogSpec {
  readonly title: string;
  readonly body: readonly HTMLElement[];
  /** Extra class for sizing (ed-dialog-wide, ed-dialog-sheet). */
  readonly className?: string;
  /** Called after it closes, however it closed. */
  onClose?(): void;
  /** What to focus first (defaults to the first focusable inside the body). */
  readonly focus?: HTMLElement;
}

export interface OpenDialog {
  close(): void;
  readonly node: HTMLElement;
}

let current: OpenDialog | null = null;
let seq = 0;

export function isDialogOpen(): boolean {
  return current !== null;
}

export function closeDialog(): void {
  current?.close();
}

export function openDialog(host: HTMLElement, spec: DialogSpec): OpenDialog {
  current?.close();
  const back = document.activeElement as HTMLElement | null;
  const id = `ed-dialog-${++seq}`;
  const panel = el('div', { className: `ed-dialog ${spec.className ?? ''}`, attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id } },
    el('header', { className: 'ed-dialog-head' }, el('h2', { id, textContent: spec.title }), button('Close', () => close(), { className: 'ed-btn ed-icon-btn ed-dialog-x', title: 'Close (Esc)' }, icon('close', 14))),
    el('div', { className: 'ed-dialog-body' }, ...spec.body));
  const scrim = el('div', { className: 'ed-scrim' }, panel);
  scrim.addEventListener('mousedown', (e) => e.target === scrim && close());
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      return close();
    }
    trapTab(panel, e);
  });
  let open = true;
  function close(): void {
    if (!open) return;
    open = false;
    scrim.remove();
    if (current === handle) current = null;
    spec.onClose?.();
    if (back?.isConnected) back.focus();
  }
  const handle: OpenDialog = { close, node: panel };
  current = handle;
  host.append(scrim);
  (spec.focus ?? focusables(panel.querySelector('.ed-dialog-body')!)[0] ?? panel.querySelector<HTMLElement>('.ed-dialog-x'))?.focus();
  return handle;
}

/** "Are you sure?" with the dangerous choice spelled out and the safe one focused. */
export function confirmDialog(host: HTMLElement, o: { title: string; text: string; yes: string; danger?: boolean; onYes(): void }): void {
  const no = button('Keep it', () => d.close(), { className: 'ed-btn' });
  const yes = button(o.yes, () => (d.close(), o.onYes()), { className: o.danger ? 'ed-btn ed-danger' : 'ed-btn ed-primary' });
  const d = openDialog(host, { title: o.title, className: 'ed-dialog-small', body: [el('p', { className: 'ed-dialog-text', textContent: o.text }), el('div', { className: 'ed-dialog-actions' }, no, yes)], focus: no });
}
