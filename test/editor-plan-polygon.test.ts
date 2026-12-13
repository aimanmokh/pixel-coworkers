import { describe, expect, it } from 'vitest';
import { planTransform, ROTATIONS } from '../src/core/layout-doc';
import { planPolygon } from '../src/web/editor/overlay';
import type { LayoutProjection } from '../src/web/layout-projection';

/** A flat projection: a world block is its own corners, so the test reads world rects back. */
const flat: LayoutProjection = { tileAt: (x, y) => [x, y], tilePolygon: (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], pickReach: 0, pickStep: 1 };
const footprint = [{ x: 0, y: 0, w: 6, h: 4 }];
const area = (poly: [number, number][]): number => Math.abs((poly[1]![0] - poly[0]![0]) * (poly[2]![1] - poly[1]![1]));

describe('tools drawing in the plan frame', () => {
  it.each(ROTATIONS.map((r) => [r]))('maps whole tiles like the transform at %i degrees', (r) => {
    const t = planTransform(footprint, r);
    const poly = planPolygon(flat, t)(2, 1, 3, 2);
    const w = t.rect({ x: 2, y: 1, w: 3, h: 2 });
    expect(poly[0]).toEqual([w.x, w.y]);
    expect(area(poly)).toBeCloseTo(6);
  });

  it.each(ROTATIONS.map((r) => [r]))('keeps a thin edge strip thin at %i degrees', (r) => {
    const t = planTransform(footprint, r);
    const poly = planPolygon(flat, t)(1, 2, 1, 0.22);
    expect(area(poly)).toBeCloseTo(0.22);
    const tile = t.tile({ x: 1, y: 2 });
    for (const [x, y] of poly) {
      expect(x).toBeGreaterThanOrEqual(tile.x - 1e-9);
      expect(x).toBeLessThanOrEqual(tile.x + 1 + 1e-9);
      expect(y).toBeGreaterThanOrEqual(tile.y - 1e-9);
      expect(y).toBeLessThanOrEqual(tile.y + 1 + 1e-9);
    }
  });
});
