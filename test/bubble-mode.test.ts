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
  it('waits for the first letter before drawing a box', () => {
    expect(hasTextToShow(-1, 10, false)).toBe(false);
    expect(hasTextToShow(0, 10, false)).toBe(false);
    expect(hasTextToShow(1, 10, false)).toBe(true);
  });
  it('keeps a paged reply on screen between pages, and empty-text bubbles never show', () => {
    expect(hasTextToShow(0, 10, true)).toBe(true);
    expect(hasTextToShow(0, 0, false)).toBe(false);
  });
});
