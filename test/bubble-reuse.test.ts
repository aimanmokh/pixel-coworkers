import { describe, expect, it } from 'vitest';
import { layoutBubbles, type BubbleRequest, type LayoutOptions } from '../src/web/bubble-layout';
import { BubbleLayoutCache, RELAYOUT_MS } from '../src/web/bubble-reuse';

const VIEW = { width: 800, height: 600, margin: 4 };
const OPTS: LayoutOptions = { cap: Infinity, gap: 4, tail: 8, wide: true };
const req = (id: string, ax: number, ay: number, w = 120): BubbleRequest => ({ id, anchorX: ax, anchorY: ay, w, h: 40, priority: 3, required: false });

describe('reusing last frame\'s bubble layout (keeps the per-frame cost low)', () => {
  it('lays out afresh the first time, then reuses the spots while nothing changes', () => {
    const cache = new BubbleLayoutCache();
    const list = [req('a', 200, 300), req('b', 500, 300)];
    const first = cache.layout(list, VIEW, OPTS, 0);
    expect(first).toEqual(layoutBubbles(list, VIEW, OPTS));
    expect(cache.layout(list, VIEW, OPTS, 16)).toEqual(first);
    expect(cache.fresh).toBe(false);
  });

  it('moves each reused bubble with its speaker', () => {
    const cache = new BubbleLayoutCache();
    const first = cache.layout([req('a', 200, 300)], VIEW, OPTS, 0);
    const moved = cache.layout([req('a', 203, 298)], VIEW, OPTS, 16);
    expect(moved.placed[0]).toMatchObject({ x: first.placed[0]!.x + 3, y: first.placed[0]!.y - 2 });
  });

  it('lays out afresh when the bubbles change, after a while, or when a moved bubble would overlap', () => {
    const cache = new BubbleLayoutCache();
    cache.layout([req('a', 200, 300), req('b', 500, 300)], VIEW, OPTS, 0);
    cache.layout([req('a', 200, 300), req('b', 500, 300, 150)], VIEW, OPTS, 16);
    expect(cache.fresh).toBe(true);
    cache.layout([req('a', 200, 300), req('b', 500, 300, 150)], VIEW, OPTS, 16 + RELAYOUT_MS + 1);
    expect(cache.fresh).toBe(true);
    const t = 40 + 2 * RELAYOUT_MS;
    cache.layout([req('a', 200, 300), req('b', 500, 300, 150)], VIEW, OPTS, t);
    const close = cache.layout([req('a', 200, 300), req('b', 260, 300, 150)], VIEW, OPTS, t + 16);
    expect(cache.fresh).toBe(true);
    const [p, q] = close.placed;
    expect(p!.x < q!.x + q!.w && q!.x < p!.x + p!.w && p!.y < q!.y + q!.h && q!.y < p!.y + p!.h).toBe(false);
  });

  it('lays out afresh when a reused bubble would cover an obstacle', () => {
    const cache = new BubbleLayoutCache();
    cache.layout([req('a', 400, 300)], VIEW, OPTS, 0);
    cache.layout([req('a', 400, 300)], VIEW, { ...OPTS, obstacles: [{ x: 300, y: 200, w: 200, h: 100 }] }, 16);
    expect(cache.fresh).toBe(true);
  });

  it('holds a reused bubble inside the view when its speaker walks toward the edge', () => {
    const cache = new BubbleLayoutCache();
    cache.layout([req('a', 400, 60)], VIEW, OPTS, 0);
    const p = cache.layout([req('a', 400, 30)], VIEW, OPTS, 16).placed[0]!;
    expect(p.y).toBeGreaterThanOrEqual(4);
    expect(p.y + p.h).toBeLessThanOrEqual(596);
  });
});
