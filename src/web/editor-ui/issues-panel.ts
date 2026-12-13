import type { DocIssue } from '../../core/layout-doc/validate';
import { button, el, roveFocus } from './dom';
import { icon } from './icons';

/**
 * The problems list: errors first (they block Save and Try it), then warnings. Each is a button:
 * it selects the piece or room at fault and brings its tiles into view. Collapses to its header;
 * the header always says how many there are, so the count is never hidden.
 */

export interface IssuesHandlers {
  show(issue: DocIssue): void;
}

const MAX_SHOWN = 60;

export class IssuesPanel {
  readonly node: HTMLElement;
  private readonly list: HTMLElement;
  private readonly title: HTMLElement;
  private readonly toggle: HTMLButtonElement;
  private shown: readonly DocIssue[] | null = null;

  constructor(private readonly h: IssuesHandlers) {
    this.title = el('span', { className: 'ed-issues-title' });
    this.toggle = button('Show or hide the problems', () => this.setOpen(this.list.hidden), { className: 'ed-issues-toggle', attrs: { 'aria-expanded': 'true', 'aria-controls': 'ed-issues-list' } }, this.title);
    this.list = el('ol', { className: 'ed-issues-list', id: 'ed-issues-list' });
    this.list.addEventListener('keydown', (e) => roveFocus(this.list, '.ed-issue', e, 'y') && e.preventDefault());
    this.node = el('section', { className: 'ed-panel ed-issues', attrs: { 'aria-label': 'Problems' } }, this.toggle, this.list);
  }

  render(issues: readonly DocIssue[]): void {
    if (issues === this.shown) return;
    this.shown = issues;
    const errors = issues.filter((i) => i.severity === 'error');
    const warnings = issues.filter((i) => i.severity === 'warning');
    this.node.dataset.state = errors.length > 0 ? 'bad' : warnings.length > 0 ? 'warn' : 'good';
    this.title.replaceChildren(icon(errors.length > 0 ? 'warning' : 'check', 14), el('b', { textContent: this.heading(errors.length, warnings.length) }), el('span', { className: 'ed-caret', attrs: { 'aria-hidden': 'true' } }));
    const items = [...errors, ...warnings].slice(0, MAX_SHOWN).map((issue) => el('li', {}, this.item(issue)));
    const more = issues.length > MAX_SHOWN ? [el('li', { className: 'ed-more', textContent: `…and ${issues.length - MAX_SHOWN} more.` })] : [];
    const ok = issues.length === 0 ? [el('li', { className: 'ed-ok', textContent: 'Everyone can get to work. This office is ready to save.' })] : [];
    this.list.replaceChildren(...items, ...more, ...ok);
  }

  /** Open the list and focus its first problem (Save pressed while errors remain). */
  focusFirst(): void {
    this.setOpen(true);
    this.list.querySelector<HTMLElement>('.ed-issue')?.focus();
  }

  private heading(errors: number, warnings: number): string {
    if (errors > 0) return `${errors} problem${errors === 1 ? '' : 's'} to fix${warnings > 0 ? ` · ${warnings} warning${warnings === 1 ? '' : 's'}` : ''}`;
    return warnings > 0 ? `Ready · ${warnings} warning${warnings === 1 ? '' : 's'}` : 'Ready to save';
  }

  private item(issue: DocIssue): HTMLButtonElement {
    const where = issue.piece || issue.room || issue.tiles.length > 0;
    const title = where ? 'Show me where' : 'Find what is missing in the catalog';
    return button(issue.message, () => this.h.show(issue), { className: `ed-issue ed-issue-${issue.severity}`, title }, icon(issue.severity === 'error' ? 'warning' : 'help', 12), el('span', { textContent: issue.message }));
  }

  private setOpen(open: boolean): void {
    this.list.hidden = !open;
    this.toggle.setAttribute('aria-expanded', String(open));
  }
}
