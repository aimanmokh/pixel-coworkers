/**
 * The last Esc step in the editor (nothing placing, Select tool, nothing selected) asks before it
 * closes: the first press shows a hint, a second press within the window closes, and the hint
 * lapses after it.
 */

export const CLOSE_HINT = 'Press Esc again to close the editor';
export const CLOSE_WINDOW_MS = 1500;

export interface EscCloseState {
  /** When the first Esc asked to close, or null when nothing is pending. */
  readonly askedAt: number | null;
}

export const IDLE_ESC: EscCloseState = { askedAt: null };

/** Is a close request still pending (and its hint showing) at `now`? */
export function closeHintShown(s: EscCloseState, now: number): boolean {
  return s.askedAt !== null && now - s.askedAt <= CLOSE_WINDOW_MS;
}

/** An Esc with nothing left to step back from: ask the first time, close on a quick second press. */
export function pressFinalEsc(s: EscCloseState, now: number): { state: EscCloseState; close: boolean } {
  if (closeHintShown(s, now)) return { state: IDLE_ESC, close: true };
  return { state: { askedAt: now }, close: false };
}
