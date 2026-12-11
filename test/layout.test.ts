import { describe, expect, it } from 'vitest';
import { BubbleLayout } from '../src/core/layout';

describe('BubbleLayout', () => {
  it('keeps a bubble where it wants to be when there is room', () => {
    const l = new BubbleLayout(4);
    expect(l.place({ x: 10, y: 100, w: 50, h: 20 }, 0, false)).toEqual({ x: 10, y: 100 });
  });

  it('lifts an overlapping bubble above the one already placed', () => {
    const l = new BubbleLayout(4);
    l.place({ x: 10, y: 100, w: 50, h: 20 }, 0, false);
    const next = l.place({ x: 30, y: 105, w: 50, h: 20 }, 0, false);
    expect(next).toEqual({ x: 30, y: 76 });
  });

  it('does not move bubbles that do not overlap horizontally', () => {
    const l = new BubbleLayout(4);
    l.place({ x: 10, y: 100, w: 50, h: 20 }, 0, false);
    expect(l.place({ x: 100, y: 100, w: 50, h: 20 }, 0, false)).toEqual({ x: 100, y: 100 });
  });

  it('drops an optional bubble when there is no room left, but always places a required one', () => {
    const l = new BubbleLayout(4);
    l.place({ x: 0, y: 0, w: 100, h: 30 }, 0, true);
    expect(l.place({ x: 0, y: 5, w: 100, h: 30 }, 0, false)).toBeNull();
    expect(l.place({ x: 0, y: 5, w: 100, h: 30 }, 0, true)).toEqual({ x: 0, y: 5 });
  });
});
