import { describe, expect, it } from 'vitest';
import { beaconBoxes, beaconMetrics } from '../src/web/beacon';
import { NAME_ZOOM, tagMode } from '../src/web/scene-tags';

describe('"needs you" beacon', () => {
  it('keeps one screen size whatever the zoom', () => {
    const a = beaconMetrics(1);
    expect(a.rx).toBeGreaterThanOrEqual(14);
    expect(a.ry * 2).toBe(a.rx);
    expect(a.hand).toBeGreaterThanOrEqual(14);
    expect(beaconMetrics(2).rx).toBe(a.rx * 2);
  });

  it('pulses between two whole-pixel sizes (stepped, not smooth)', () => {
    const sizes = new Set(Array.from({ length: 40 }, (_, i) => beaconMetrics(1, i * 50).rx));
    expect(sizes.size).toBe(2);
  });

  it('reserves screen room for the hand icon so bubbles stay clear of it', () => {
    const [box] = beaconBoxes(1, 100, 200);
    expect(box!.y + box!.h).toBeLessThanOrEqual(200);
    expect(box!.x).toBeLessThan(100);
    expect(box!.x + box!.w).toBeGreaterThan(100);
  });
});

describe('name tags by zoom', () => {
  it('show a dot when zoomed out and a name once people are big enough', () => {
    expect(tagMode(1)).toBe('dot');
    expect(tagMode(NAME_ZOOM - 0.01)).toBe('dot');
    expect(tagMode(NAME_ZOOM)).toBe('name');
    expect(tagMode(3)).toBe('name');
  });
});
