import { describe, expect, it } from 'vitest';
import { bubbleShape, layoutRules, type Talker } from '../src/web/chat-bubbles';
import { COMPACT_BELOW } from '../src/web/overlay';

const FIT = 0.73;
const helper: Talker = { kind: 'speak', focused: false, followed: false, lead: false, waiting: false };

describe('chat bubbles: Always', () => {
  it('shows every bubble in full at fit zoom, helpers included, without hovering', () => {
    for (const kind of ['speak', 'reply', 'note', 'tag', 'thought'] as const) expect(bubbleShape('always', FIT, { ...helper, kind })).toBe('full');
  });

  it('lays out with no cap and no per-room limit, falling back to a scrolling bubble before a chip', () => {
    expect(layoutRules('always')).toEqual({ cap: Infinity, perGroup: undefined, compact: true, wide: true, dimmed: 0.8 });
  });
});

describe('chat bubbles: Auto', () => {
  it('keeps the zoom-based behaviour: chips at fit zoom, full when zoomed in', () => {
    expect(bubbleShape('auto', FIT, helper)).toBe('dot');
    expect(bubbleShape('auto', COMPACT_BELOW, helper)).toBe('full');
    expect(bubbleShape('auto', FIT, { ...helper, kind: 'ask' })).toBe('full');
    expect(bubbleShape('auto', FIT, { ...helper, focused: true })).toBe('full');
  });

  it('keeps the old cap of three and one ordinary bubble per room (long text may scroll rather than drop)', () => {
    expect(layoutRules('auto')).toEqual({ cap: 3, perGroup: 1, compact: true, wide: false, dimmed: 0.45 });
  });
});

describe('chat bubbles: Important only', () => {
  it('gives leads, people waiting on you and the hovered person full bubbles', () => {
    expect(bubbleShape('important', FIT, { ...helper, lead: true })).toBe('full');
    expect(bubbleShape('important', FIT, { ...helper, waiting: true })).toBe('full');
    expect(bubbleShape('important', FIT, { ...helper, kind: 'ask' })).toBe('full');
    expect(bubbleShape('important', FIT, { ...helper, focused: true })).toBe('full');
  });

  it('turns everyone else into a chip, at any zoom', () => {
    expect(bubbleShape('important', FIT, helper)).toBe('dot');
    expect(bubbleShape('important', 4, { ...helper, kind: 'reply' })).toBe('dot');
  });

  it('lays the important ones out like Always', () => {
    expect(layoutRules('important')).toEqual(layoutRules('always'));
  });
});

describe('the followed person', () => {
  it('always gets a full bubble, in every mode and at every zoom', () => {
    for (const mode of ['always', 'auto', 'important'] as const) expect(bubbleShape(mode, FIT, { ...helper, followed: true })).toBe('full');
  });
});
