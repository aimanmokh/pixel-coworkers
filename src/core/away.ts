import type { AgentEvent } from './types';

/**
 * "While you were away": counts what the agents did between you leaving the
 * office tab and coming back, so a glance tells you what changed.
 */

export interface AwaySummary {
  readonly awayMs: number;
  /** Turns your agents finished (hires' turns are not counted). */
  readonly turns: number;
  readonly files: readonly string[];
  readonly commands: number;
  readonly failures: number;
  readonly hires: number;
  readonly questions: number;
}

/** Away for less than this is a glance, not worth a summary. */
const MIN_AWAY_MS = 60_000;
const MAX_FILES = 50;

export class AwayLog {
  private since: number | null = null;
  private turns = 0;
  private files = new Set<string>();
  private commands = 0;
  private failures = 0;
  private hires = 0;
  private questions = 0;

  /** You switched away from the office: start counting from zero. */
  leave(now: number): void {
    this.since = now;
    this.turns = this.commands = this.failures = this.hires = this.questions = 0;
    this.files = new Set();
  }

  record(ev: AgentEvent, isSubagent: boolean): void {
    if (this.since === null) return;
    switch (ev.t) {
      case 'turn_end':
        if (!isSubagent) this.turns += 1;
        return;
      case 'tool_start':
        if (ev.kind === 'edit' && this.files.size < MAX_FILES) this.files.add(ev.label);
        if (ev.kind === 'bash') this.commands += 1;
        return;
      case 'tool_end':
        if (!ev.ok && !ev.denied) this.failures += 1;
        return;
      case 'subagent_start':
        this.hires += 1;
        return;
      case 'waiting':
        this.questions += 1;
        return;
      default:
        return;
    }
  }

  /** What happened since you left, or null for a short glance or a quiet spell. Stops counting. */
  summary(now: number): AwaySummary | null {
    if (this.since === null) return null;
    const awayMs = now - this.since;
    this.since = null;
    const busy = this.turns + this.files.size + this.commands + this.hires + this.questions > 0;
    if (awayMs < MIN_AWAY_MS || !busy) return null;
    return { awayMs, turns: this.turns, files: [...this.files], commands: this.commands, failures: this.failures, hires: this.hires, questions: this.questions };
  }
}
