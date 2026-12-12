import type { AgentEvent } from './types';

/**
 * What Engineering's props remember of the work, so its traces outlast the moment: the last command
 * typed at the terminal and how it ended, when the API last failed, when each todo was ticked off,
 * and the crumpled paper of failed tool calls waiting in the bin for the night cleaner.
 */

export interface Command {
  readonly text: string;
  readonly at: number;
  /** null while it runs. */
  readonly ok: boolean | null;
  readonly endedAt: number | null;
}

const todoKey = (sid: string, text: string): string => `${sid}\u0000${text}`;

export class EngActivity {
  private last: Command | null = null;
  private lastId = '';
  private apiError: number | null = null;
  private done = new Map<string, number>();
  private papers = 0;

  apply(ev: AgentEvent, now: number): void {
    switch (ev.t) {
      case 'tool_start':
        if (ev.kind === 'bash' && !ev.background) {
          this.last = { text: ev.label.replace(/^\$\s*/, ''), at: now, ok: null, endedAt: null };
          this.lastId = ev.id;
        }
        return;
      case 'tool_end':
        if (!ev.ok && !ev.denied) this.papers += 1;
        if (this.last && ev.id === this.lastId) this.last = { ...this.last, ok: ev.ok, endedAt: now };
        return;
      case 'api_error':
        this.apiError = now;
        return;
      case 'todos':
        for (const item of ev.items) {
          const key = todoKey(ev.sid, item.text);
          if (item.status !== 'completed') this.done.delete(key);
          else if (!this.done.has(key)) this.done.set(key, now);
        }
        return;
      default:
        return;
    }
  }

  command(): Command | null {
    return this.last;
  }

  apiErrorAt(): number | null {
    return this.apiError;
  }

  /** When this session's todo was ticked off (null if it is not done). */
  doneAt(sid: string, text: string): number | null {
    return this.done.get(todoKey(sid, text)) ?? null;
  }

  /** Crumpled paper in the bin: one per failed tool call since the bin was last emptied. */
  binPapers(): number {
    return this.papers;
  }

  /** The night cleaner empties the bin. */
  clean(): void {
    this.papers = 0;
  }
}
