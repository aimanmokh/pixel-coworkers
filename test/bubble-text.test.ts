import { describe, expect, it } from 'vitest';
import { scrollTop, SCROLL_LINE_MS, SCROLL_PAUSE_MS, windowRows, wrapFull } from '../src/web/bubble-text';

const LONG = 'The checkout page now validates the postcode before it calls the payment API, so a typo no longer costs a declined card. I also moved the retry loop into its own module and added tests for the three failure paths we saw in production last week.';

describe('full bubble text (no truncation)', () => {
  it('keeps every word of a long message, in order, with no ellipsis', () => {
    const lines = wrapFull(LONG, 34);
    expect(lines.join(' ')).toBe(LONG);
    expect(lines.join('')).not.toContain('…');
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(34);
    expect(lines.length).toBeGreaterThan(4);
  });

  it('still balances a short text (no lone last word)', () => {
    const lines = wrapFull('Research angle: Competitor teardown. Report three concrete ideas.', 34);
    expect(lines).toHaveLength(3);
    expect(lines.at(-1)!.split(' ').length).toBeGreaterThanOrEqual(2);
  });

  it('breaks a word longer than the width instead of cutting it', () => {
    const word = 'x'.repeat(50);
    expect(wrapFull(`see ${word}`, 20).join('')).toBe(`see${word}`);
  });

  it('keeps paragraph breaks', () => {
    expect(wrapFull('first line\n\nsecond line', 30)).toEqual(['first line', '', 'second line']);
  });

  it('returns nothing for empty text', () => {
    expect(wrapFull('   ', 30)).toEqual([]);
  });
});

describe('scrolling a bubble that has no room for all its lines', () => {
  it('offers the tallest window that fits, then a short one, never the full height', () => {
    expect(windowRows(20, 8)).toEqual([8, 3]);
    expect(windowRows(5, 8)).toEqual([3]);
    expect(windowRows(3, 8)).toEqual([2]);
    expect(windowRows(1, 8)).toEqual([]);
  });

  it('once typed, holds at the bottom (where the typing left off), then starts over from the top a line at a time', () => {
    expect(scrollTop(10, 3, 0, null)).toBe(7);
    expect(scrollTop(10, 3, SCROLL_PAUSE_MS - 1, null)).toBe(7);
    expect(scrollTop(10, 3, SCROLL_PAUSE_MS + 10, null)).toBe(0);
    expect(scrollTop(10, 3, 2 * SCROLL_PAUSE_MS + SCROLL_LINE_MS, null)).toBeCloseTo(1);
    expect(scrollTop(10, 3, 2 * SCROLL_PAUSE_MS + 7 * SCROLL_LINE_MS + 10, null)).toBe(7);
  });

  it('follows the line being typed so the caret is never out of sight', () => {
    expect(scrollTop(10, 3, 0, 6)).toBe(4);
    expect(scrollTop(10, 3, 0, 1)).toBe(0);
  });

  it('never scrolls when every line fits', () => {
    expect(scrollTop(3, 3, 99_999, null)).toBe(0);
  });
});
