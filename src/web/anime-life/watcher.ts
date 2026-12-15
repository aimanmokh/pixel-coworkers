import type { Act } from '../../core/director';
import type { Activity } from '../people/poses';
import { chatEvent, type AnimeEvent } from './moods';

/** Turns what a person is doing into events: each change is told once, and nothing on first sight. */

export interface Watched {
  readonly act: Act | null;
  /** At the place their work is done. */
  readonly arrived: boolean;
  /** A helper: their note is a brief from the lead, a lead's is a word from the boss. */
  readonly hire: boolean;
  readonly waiting: boolean;
  readonly activity: Activity | null;
  /** Small talk being said right now. */
  readonly line: string | null;
  /** What they say ends in a question. */
  readonly question: boolean;
}

const NONE: readonly AnimeEvent[] = [];

function began(now: Watched): AnimeEvent | null {
  if (!now.arrived) return null;
  if (now.act === 'report') return 'done';
  if (now.act === 'note') return now.hire ? 'briefed' : 'told';
  return (now.act === 'message' || now.act === 'speak') && now.question ? 'asked' : null;
}

export class Watcher {
  private was: Watched | null = null;

  see(now: Watched): readonly AnimeEvent[] {
    const was = this.was;
    this.was = now;
    if (!was) return NONE;
    const events: (AnimeEvent | null)[] = [];
    if (now.waiting && !was.waiting) events.push('needs-you');
    if (now.act !== was.act || now.arrived !== was.arrived) events.push(began(now));
    if (now.activity === 'highfive' && was.activity !== 'highfive') events.push('high-five');
    if (now.line !== null && now.line !== was.line) events.push(chatEvent(now.line));
    return events.length === 0 ? NONE : events.filter((e): e is AnimeEvent => e !== null);
  }
}
