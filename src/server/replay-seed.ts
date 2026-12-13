import type { AgentEvent } from '../core/types';

/**
 * The demo replay starts at a busy moment instead of an empty office, and a viewer who joins late
 * is caught up on what is going on (PPL-14). Pure.
 */

/**
 * The index to start playing from: just after the moment the most helpers are in the office, but
 * never past the first question to you, so the demo always shows someone waiting on you.
 */
export function busiestAt(events: readonly AgentEvent[]): number {
  const ask = events.findIndex((ev) => ev.t === 'tool_start' && ev.kind === 'ask');
  const present = new Set<string>();
  let best = 0;
  let at = 0;
  events.slice(0, ask < 0 ? events.length : ask).forEach((ev, i) => {
    if (ev.t === 'subagent_start') present.add(ev.sid);
    if (ev.t === 'turn_end') present.delete(ev.sid);
    if (present.size > best) {
      best = present.size;
      at = i + 1;
    }
  });
  return at;
}

/** How many recent events a late joiner replays to catch up. */
export const CATCH_UP = 400;

/** The recent events to send a late joiner (the hires themselves are sent separately). */
export function catchUp(played: readonly AgentEvent[], keep = CATCH_UP): AgentEvent[] {
  return played.filter((e) => e.t !== 'subagent_start' && e.t !== 'session').slice(-keep);
}
