import type { Intent } from '../core/director';
import { THINK_TIMER_AFTER_MS, THINK_VISIBLE_AFTER_MS } from './character-pace';
import { typingMs, type Bubble, type Card } from './character-types';

/** What a person's speech bubble says about the errand they have arrived at. */
export function intentBubble(i: Intent, now: number, hire: boolean, name: string): Bubble | null {
  const counted = i.count > 1 ? `${i.label}  ×${i.count}` : i.label;
  switch (i.act) {
    case 'speak':
      return { kind: 'speak', text: i.text, since: i.arrivedAt ?? now, typeMs: typingMs(i.text, i.minHold) };
    case 'note':
      return hire
        ? { kind: 'note', text: i.text, title: 'BRIEF FROM LEAD' }
        : { kind: 'tag', text: 'reading your note' };
    case 'message':
      return { kind: 'speak', text: i.text, since: i.arrivedAt ?? now, typeMs: typingMs(i.text, i.minHold) };
    case 'mail':
      if (i.text) return { kind: 'note', text: i.text, title: '✉ MESSAGE FROM A TEAMMATE', since: i.arrivedAt ?? now, typeMs: typingMs(i.text, i.minHold) };
      return i.label ? { kind: 'tag', text: i.label } : null;
    case 'think': {
      if (i.text) {
        const title = i.label ? i.label.toUpperCase() : 'THINKING';
        return { kind: 'thought', text: i.text, title, since: i.arrivedAt ?? now, typeMs: typingMs(i.text, i.minHold) };
      }
      if (i.label) return { kind: 'tag', text: `💭 ${i.label}` };
      const elapsed = now - (i.arrivedAt ?? now);
      if (elapsed < THINK_VISIBLE_AFTER_MS) return null;
      return { kind: 'think', text: elapsed > THINK_TIMER_AFTER_MS ? `${Math.round(elapsed / 1000)}s` : '' };
    }
    case 'report': {
      const text = i.text || (hire ? 'Report is ready.' : 'Done.');
      const title = hire ? `REPORT FROM ${name.toUpperCase().slice(0, 24)}` : 'REPLY';
      return { kind: 'reply', text, title, since: i.arrivedAt ?? now, typeMs: typingMs(text, i.minHold) };
    }
    case 'archive':
      return { kind: 'tag', text: 'Packing old context…' };
    case 'type':
    case 'bash':
      return null;
    default:
      return i.label ? { kind: 'tag', text: counted } : null;
  }
}

/** What a person's bubble shows: needing you first, then waiting in line, idle states, the errand. */
export function personBubble(p: {
  readonly intent: Intent | null;
  readonly waiting: boolean;
  /** The station they are queueing for, once standing in the line. */
  readonly queuedFor: string | null;
  readonly asleep: boolean;
  readonly chat: string | null;
  readonly hire: boolean;
  readonly name: string;
  readonly now: number;
}): Bubble | null {
  const i = p.intent;
  if (p.waiting) return { kind: 'ask', text: i?.act === 'ask' ? i.label : `Needs you: ${i?.label ?? ''}` };
  if (p.queuedFor) return { kind: 'tag', text: p.queuedFor === 'boss' ? 'waiting to see the boss' : `in line for the ${p.queuedFor}` };
  if (!i) {
    if (p.asleep) return { kind: 'zzz', text: 'z z z' };
    return p.chat ? { kind: 'speak', text: p.chat } : null;
  }
  if (i.arrivedAt === null && i.station !== 'here') return null;
  return intentBubble(i, p.now, p.hire, p.name);
}

/** The code or terminal card shown while typing or running a command. */
export function personCard(i: Intent | null): Card | null {
  if (!i || i.arrivedAt === null) return null;
  if (i.act === 'type') return { kind: 'code', title: i.label, lines: i.lines, output: [], failed: i.failed };
  if (i.act === 'bash') return { kind: 'term', title: i.label, lines: [], output: i.output, failed: i.failed };
  return null;
}
