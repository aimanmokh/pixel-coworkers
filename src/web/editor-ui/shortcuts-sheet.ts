import { el, kbd } from './dom';
import { openDialog } from './dialog';
import { SHEET } from './shortcuts';

/** The ? sheet: every shortcut, grouped, drawn from the same table the keyboard map uses. */
export function openShortcutsSheet(host: HTMLElement): void {
  const groups = SHEET.map((g) =>
    el('section', { className: 'ed-sheet-group' }, el('h3', { textContent: g.title }),
      el('dl', {}, ...g.rows.flatMap((r) => [el('dt', {}, ...r.keys.flatMap((k, i) => (i === 0 ? [kbd(k)] : [el('span', { className: 'ed-plus', textContent: '+' }), kbd(k)]))), el('dd', { textContent: r.label })]))));
  openDialog(host, {
    title: 'Keyboard shortcuts',
    className: 'ed-dialog-sheet',
    body: [el('div', { className: 'ed-sheet' }, ...groups), el('p', { className: 'ed-dialog-note', textContent: 'Ctrl is Cmd on a Mac. Shortcuts pause while you type in a field.' })],
  });
}
