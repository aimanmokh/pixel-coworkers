import { describe, expect, it } from 'vitest';
import { bubbleMode, COMPACT_BELOW } from '../src/web/overlay';
import { hasTextToShow } from '../src/web/bubble-draw';

describe('bubbles when zoomed out', () => {
  it('shows every bubble in full when people are big enough to read', () => {
    for (const kind of ['speak', 'reply', 'note', 'tag', 'thought', 'ask'] as const) expect(bubbleMode(COMPACT_BELOW, kind, false)).toBe('full');
  });

  it('shrinks ordinary bubbles to a dot when zoomed out', () => {
    for (const kind of ['speak', 'reply', 'note', 'tag', 'thought'] as const) expect(bubbleMode(1, kind, false)).toBe('dot');
  });

  it('always shows "needs you", sleep and thinking in full, and whoever you point at', () => {
    expect(bubbleMode(0.5, 'ask', false)).toBe('full');
    expect(bubbleMode(0.5, 'zzz', false)).toBe('full');
    expect(bubbleMode(0.5, 'think', false)).toBe('full');
    expect(bubbleMode(0.5, 'reply', true)).toBe('full');
  });
});

describe('typed bubbles', () => {
  it('waits for the first word before drawing a box (a box with only a caret reads as a glitch)', () => {
    expect(hasTextToShow(-1, 10, null)).toBe(false);
    expect(hasTextToShow(0, 10, null)).toBe(false);
    expect(hasTextToShow(1, 10, null)).toBe(false);
    expect(hasTextToShow(3, 10, null)).toBe(false);
    expect(hasTextToShow(4, 10, null)).toBe(true);
  });
  it('shows a very short text as soon as it is all typed', () => {
    expect(hasTextToShow(2, 2, null)).toBe(true);
  });
  it('waits for the first word of a reply too, then keeps it up between later pages', () => {
    expect(hasTextToShow(0, 10, 0)).toBe(false);
    expect(hasTextToShow(4, 10, 0)).toBe(true);
    expect(hasTextToShow(0, 10, 1)).toBe(true);
  });
  it('never shows an empty text', () => {
    expect(hasTextToShow(0, 0, null)).toBe(false);
  });
});
