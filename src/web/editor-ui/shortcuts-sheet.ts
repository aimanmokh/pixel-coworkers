import { button, el, kbd } from './dom';
import { closeDialog, openDialog } from './dialog';
import { SHEET } from './shortcuts';

/** The ? sheet: every shortcut, grouped, drawn from the same table the keyboard map uses, and a way back into the tour. */
export function openShortcutsSheet(host: HTMLElement, tour?: () => void): void {
  const groups = SHEET.map((g) =>
    el('section', { className: 'ed-sheet-group' }, el('h3', { textContent: g.title }),
      el('dl', {}, ...g.rows.flatMap((r) => [el('dt', {}, ...r.keys.flatMap((k, i) => (i === 0 ? [kbd(k)] : [el('span', { className: 'ed-plus', textContent: '+' }), kbd(k)]))), el('dd', { textContent: r.label })]))));
  const replay = tour ? button('Show the tour again', () => (closeDialog(), tour()), { className: 'ed-btn ed-small' }) : null;
  const sheet = openDialog(host, {
    title: 'Keyboard shortcuts',
    className: 'ed-dialog-sheet',
    body: [el('div', { className: 'ed-sheet' }, ...groups), el('div', { className: 'ed-dialog-actions ed-sheet-foot' }, el('p', { className: 'ed-dialog-note', textContent: 'Ctrl is Cmd on a Mac. Shortcuts pause while you type in a field.' }), replay)],
  });
  sheet.node.querySelector<HTMLElement>('.ed-dialog-x')?.focus();
}
