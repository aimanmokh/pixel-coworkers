import type { AwayLog, AwaySummary } from '../core/away';

/** "While you were away": a small card when you come back to the office after a while. */

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** The card's lines; stream-safe drops file names (everything after the colon). */
export function awayLines(s: AwaySummary, safe: boolean): string[] {
  const lines = [
    s.questions > 0 ? `⚠ ${plural(s.questions, 'agent needs', 'agents need')} you` : '',
    s.turns > 0 ? `${plural(s.turns, 'turn', 'turns')} finished` : '',
    s.files.length > 0 ? `${plural(s.files.length, 'file', 'files')} edited: ${s.files.slice(0, 4).join(', ')}${s.files.length > 4 ? '…' : ''}` : '',
    s.commands > 0 ? `${plural(s.commands, 'command', 'commands')} run${s.failures > 0 ? `, ${plural(s.failures, 'failure', 'failures')}` : ''}` : '',
    s.hires > 0 ? `${plural(s.hires, 'agent', 'agents')} hired` : '',
  ].filter(Boolean);
  return safe ? lines.map((line) => line.replace(/: .*$/, '')) : lines;
}

export class AwayCard {
  private last: AwaySummary | null = null;

  constructor(
    private readonly root: HTMLElement,
    log: AwayLog,
    private readonly isSafe: () => boolean,
  ) {
    root.querySelector('[data-away-close]')?.addEventListener('click', () => (root.hidden = true));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return log.leave(Date.now());
      const summary = log.summary(Date.now());
      if (summary) this.show(summary);
    });
  }

  /** Redraw an open card, for example when stream-safe changes. */
  refresh(): void {
    if (this.last && !this.root.hidden) this.show(this.last);
  }

  private show(s: AwaySummary): void {
    this.last = s;
    this.root.querySelector<HTMLElement>('[data-away-for]')!.textContent = ` · ${Math.round(s.awayMs / 60_000)} min`;
    const list = this.root.querySelector<HTMLElement>('[data-away-list]')!;
    list.replaceChildren(...awayLines(s, this.isSafe()).map((line) => Object.assign(document.createElement('li'), { textContent: line })));
    this.root.hidden = false;
  }
}
