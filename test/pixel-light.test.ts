import { describe, expect, it } from 'vitest';
import { bayer4, bandAt, ellipseSpans, poolRings, stepMix, tileEllipse } from '../src/web/pixel-light';

describe('ordered dither', () => {
  it('covers 0..15 once per 4x4 cell', () => {
    const seen = new Set<number>();
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) seen.add(bayer4(x, y));
    expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, i) => i));
    expect(bayer4(5, 6)).toBe(bayer4(1, 2));
  });

  it('picks whole bands, dithering only inside the blend zone between two', () => {
    expect(bandAt(0, 4, 0, 0)).toBe(0);
    expect(bandAt(0.999, 4, 0, 0)).toBe(3);
    const mid = new Set<number>();
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) mid.add(bandAt(0.5, 4, x, y));
    expect([...mid].every((b) => b === 1 || b === 2)).toBe(true);
    expect(mid.size).toBe(2);
  });
});

describe('pixel ellipses', () => {
  it('are 2:1, symmetric, and whole pixels', () => {
    const spans = ellipseSpans(20, 10);
    expect(spans[0]![0]).toBe(-9);
    expect(spans.at(-1)![0]).toBe(9);
    const widest = Math.max(...spans.map(([, h]) => h));
    expect(widest).toBe(20);
    for (const [dy, half] of spans) {
      expect(Number.isInteger(half)).toBe(true);
      expect(spans.find(([d]) => d === -dy)![1]).toBe(half);
    }
  });

  it('a tile-space circle becomes a 2:1 screen ellipse', () => {
    const [rx, ry] = tileEllipse(2);
    expect(rx / ry).toBeCloseTo(2, 5);
    expect(rx).toBeGreaterThan(40);
  });
});

describe('light pools', () => {
  it('step down in strength from the core outward, with only the rim dithered', () => {
    const rings = poolRings(0.3);
    expect(rings.map((r) => r.scale)).toEqual([...rings.map((r) => r.scale)].sort((a, b) => b - a));
    expect(rings.at(-1)!.scale).toBeLessThan(0.6);
    expect(rings[0]!.dither).toBe(true);
    expect(rings.slice(1).every((r) => !r.dither)).toBe(true);
    const total = rings.reduce((n, r) => n + r.alpha, 0);
    expect(total).toBeCloseTo(0.3, 5);
  });
});

describe('stepped colour mix', () => {
  it('mixes hex colours and returns hex', () => {
    expect(stepMix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(stepMix('#0f1230', '#2b2a55', 0)).toBe('#0f1230');
    expect(stepMix('#0f1230', '#2b2a55', 1)).toBe('#2b2a55');
  });
});
