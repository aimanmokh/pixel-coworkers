import { wrapAll } from '../core/text';

/**
 * Bubble text shown in full (client ask: no truncation, no ellipsis, no paging): every word wrapped
 * to a readable width, the bubble growing taller. When even a tall spot cannot be found, the bubble
 * gets a shorter window that scrolls its own text slowly, a line at a time, rather than cut words.
 */

/** Time to read one line before the window moves on, and the hold at the top and at the bottom. */
export const SCROLL_LINE_MS = 2000;
export const SCROLL_PAUSE_MS = 1800;
/** The short window every long bubble can fall back to. */
const SHORT_WINDOW = 3;

/**
 * Every word of `text` on lines of at most `max` characters (words longer than that are broken,
 * paragraph breaks kept), balanced so the last line is not a lone word: the narrowest width that
 * needs no more lines than `max` does.
 */
export function wrapFull(text: string, max: number): string[] {
  const full = wrapAll(text, max);
  if (full.length <= 1 || full.includes('')) return full;
  const longest = Math.min(max, Math.max(0, ...text.split(/\s+/).map((w) => w.length)));
  for (let w = Math.max(longest, Math.ceil(text.length / full.length)); w < max; w++) {
    const tried = wrapAll(text, w);
    if (tried.length === full.length) return tried;
  }
  return full;
}

/** Window heights (in text rows) to try for a bubble of `rows` rows when the full one finds no spot: the most that fit, then a short one. */
export function windowRows(rows: number, fit: number): number[] {
  const sizes = [fit, Math.min(SHORT_WINDOW, rows - 1)].filter((s) => s >= 1 && s < rows);
  return [...new Set(sizes)].sort((a, b) => b - a);
}

/**
 * The first visible row (fractional while it glides) of a `window`-row view onto `rows` rows. While
 * typing (`caretRow` set) it follows the caret. Once typed, `elapsed` ms on, it holds at the bottom
 * where the typing left off, then starts over: hold at the top, a line every SCROLL_LINE_MS, hold.
 */
export function scrollTop(rows: number, window: number, elapsed: number, caretRow: number | null): number {
  const span = rows - window;
  if (span <= 0) return 0;
  if (caretRow !== null) return Math.min(span, Math.max(0, caretRow - window + 1));
  const cycle = 2 * SCROLL_PAUSE_MS + span * SCROLL_LINE_MS;
  const t = (Math.max(0, elapsed) + cycle - SCROLL_PAUSE_MS) % cycle;
  return Math.min(span, Math.max(0, (t - SCROLL_PAUSE_MS) / SCROLL_LINE_MS));
}
