import { typingMs, type Bubble } from './character';

/** What the boss last said to an agent, shown as a note over the boss. */
export interface BossNote {
  readonly text: string;
  readonly to: string;
  readonly since: number;
  readonly until: number;
}

const NAME_MAX = 22;

/** A note to `who`, addressed by the first name the roster shows (never the project). */
export function noteFor(text: string, who: { firstName(): string }, now: number): BossNote {
  return { text, to: who.firstName(), since: now, until: now + Math.min(9000, 2500 + text.length * 45) };
}

export function noteBubble(line: BossNote): Bubble {
  const to = line.to.length > NAME_MAX ? `${line.to.slice(0, NAME_MAX - 1)}…` : line.to;
  return { kind: 'note', text: line.text, title: `YOU → ${to.toUpperCase()}`, since: line.since, typeMs: typingMs(line.text, line.until - line.since) };
}
