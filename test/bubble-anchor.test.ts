import { describe, expect, it } from 'vitest';
import { gapToBox, layoutBubbles, type BubbleRequest, type LayoutOptions } from '../src/web/bubble-layout';
import { BubbleLayoutCache } from '../src/web/bubble-reuse';

const VIEW = { width: 1100, height: 850, margin: 12 };
const OPTS: LayoutOptions = { cap: Infinity, gap: 3, tail: 4, wide: true, reach: 72 };
const req = (id: string, ax: number, ay: number, w = 210, h = 44): BubbleRequest => ({ id, anchorX: ax, anchorY: ay, w, h, priority: 3, required: false });

describe('bubbles stay with their speaker', () => {
  it('measures how far a bubble is from the head it belongs to', () => {
    expect(gapToBox(100, 100, { x: 50, y: 40, w: 100, h: 40 })).toBe(20);
    expect(gapToBox(100, 100, { x: 50, y: 90, w: 100, h: 40 })).toBe(0);
    expect(gapToBox(0, 0, { x: 30, y: 40, w: 10, h: 10 })).toBe(50);
  });

  it('never puts a bubble off on the lawn beside the speaker: it shrinks to a chip instead', () => {
    // The whole column over the head is taken (the fitted view, the cart line in the demo): a wide layout used to set the bubble one width aside.
    const wall = { x: 280, y: 12, w: 240, h: 520 };
    const { placed, collapsed } = layoutBubbles([req('adam', 401, 527)], VIEW, { ...OPTS, obstacles: [wall] });
    for (const p of placed) expect(gapToBox(401, 527, p)).toBeLessThanOrEqual(72);
    expect(placed.length + collapsed.length).toBe(1);
    expect(layoutBubbles([req('adam', 401, 527)], VIEW, { ...OPTS, obstacles: [wall], reach: undefined }).placed[0]!.x + 210).toBeLessThan(300);
  });

  it('still lifts a bubble over a neighbour within reach', () => {
    const { placed } = layoutBubbles([req('a', 500, 400), req('b', 505, 402)], VIEW, OPTS);
    expect(placed).toHaveLength(2);
    for (const p of placed) expect(gapToBox(p.id === 'a' ? 500 : 505, p.id === 'a' ? 400 : 402, p)).toBeLessThanOrEqual(72);
  });

  it('lays out afresh rather than leave a reused bubble pinned at the edge while its speaker walks off', () => {
    const cache = new BubbleLayoutCache();
    cache.layout([req('a', 200, 300)], VIEW, OPTS, 0);
    const later = cache.layout([req('a', -150, 300)], VIEW, OPTS, 16);
    expect(cache.fresh).toBe(true);
    for (const p of later.placed) expect(gapToBox(-150, 300, p)).toBeLessThanOrEqual(72);
  });

  it('shows no bubble at the edge of the view for a speaker just off it', () => {
    const { placed, collapsed } = layoutBubbles([req('adam', -25, 560)], VIEW, OPTS);
    expect(placed).toEqual([]);
    expect(collapsed).toEqual(['adam']);
  });
});
