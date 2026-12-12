import { describe, expect, it } from 'vitest';
import type { Furniture } from '../src/core/office';
import { furnitureShadow } from '../src/web/iso-shadows';

const piece = (kind: Furniture['kind'], w = 1, h = 1): Furniture => ({ kind, rect: { x: 4, y: 6, w, h } }) as Furniture;

describe('contact shadows', () => {
  it('fall toward the lower right of a piece (light from the top-left)', () => {
    const poly = furnitureShadow(piece('desk', 3, 1))!;
    const xs = poly.map((p) => p[0]);
    const ys = poly.map((p) => p[1]);
    expect(Math.min(...xs)).toBeGreaterThan(4);
    expect(Math.max(...xs)).toBeGreaterThan(7);
    expect(Math.max(...ys)).toBeGreaterThan(7);
  });

  it('are round under potted and pole-standing pieces', () => {
    const poly = furnitureShadow(piece('plant'))!;
    expect(poly).toHaveLength(8);
    expect(Math.max(...poly.map((p) => p[0])) - Math.min(...poly.map((p) => p[0]))).toBeLessThan(1);
  });

  it('are left out for glass and the pod', () => {
    expect(furnitureShadow(piece('glass'))).toBeNull();
    expect(furnitureShadow(piece('pod', 4, 4))).toBeNull();
  });
});
