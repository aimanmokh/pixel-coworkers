import type { Intent } from '../core/director';
import { THINK_TIMER_AFTER_MS, THINK_VISIBLE_AFTER_MS } from './character-pace';
import { typingMs, type Bubble } from './character-types';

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
