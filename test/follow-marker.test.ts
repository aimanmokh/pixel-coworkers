import { describe, expect, it } from 'vitest';
import { followMarker, MARKER_BOB_PX } from '../src/web/follow-marker';

describe('the follow marker', () => {
  it('is a downward chevron: each row narrower than the one above, centred on the head', () => {
    const m = followMarker(100, 50, 1, 0);
    const widths = m.rows.map((r) => r.w);
    for (let i = 1; i < widths.length; i++) expect(widths[i]!).toBeLessThan(widths[i - 1]!);
    for (const r of m.rows) expect(r.x + (r.w - 1) / 2).toBe(100);
    expect(m.rows.at(-1)!.y + m.rows.at(-1)!.h).toBeLessThanOrEqual(50);
  });

  it('bobs gently, never more than its bob height', () => {
    const tops = Array.from({ length: 40 }, (_, i) => followMarker(100, 50, 1, i * 50).box.y);
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(MARKER_BOB_PX);
    expect(Math.max(...tops) - Math.min(...tops)).toBeGreaterThan(0);
  });

  it('scales with the device pixel ratio and reports a box that covers every row', () => {
    const m = followMarker(100, 50, 2, 0);
    for (const r of m.rows) {
      expect(r.x).toBeGreaterThanOrEqual(m.box.x);
      expect(r.x + r.w).toBeLessThanOrEqual(m.box.x + m.box.w);
      expect(r.y).toBeGreaterThanOrEqual(m.box.y);
      expect(r.y + r.h).toBeLessThanOrEqual(m.box.y + m.box.h);
    }
    expect(m.box.w).toBe(2 * followMarker(100, 50, 1, 0).box.w);
  });
});

describe('the follow marker reads at fit zoom (PPL-13)', () => {
  it('is at least 20 px wide at the smallest unit (2 px)', () => {
    expect(followMarker(100, 50, 2, 0).box.w).toBeGreaterThanOrEqual(20);
  });

  it('keeps a clear gap of at least 3 px over the head, even with hair above the head point', () => {
    for (const t of [0, 225, 450, 675]) {
      const m = followMarker(100, 50, 2, t);
      expect(50 - (m.box.y + m.box.h)).toBeGreaterThanOrEqual(3 + 4);
    }
  });
});
