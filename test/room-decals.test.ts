import { describe, expect, it } from 'vitest';
import { decalPixels, platePixels, tinyDecalPixels } from '../src/web/room-decals';

describe('room name floor decals', () => {
  it('lie along the floor at 2:1: one pixel down for every two across', () => {
    const pts = decalPixels('I', 100, 100, 1);
    const shifted = decalPixels('II', 100, 100, 1);
    const xs = pts.map((p) => p[0]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(5);
    const left = shifted.filter(([x]) => x < 100);
    const right = shifted.filter(([x]) => x >= 100);
    const top = (list: Array<[number, number]>): number => Math.min(...list.map((p) => p[1]));
    expect(top(right) - top(left)).toBe(3);
  });

  it('are centred on their spot and scale in whole pixels', () => {
    const pts = decalPixels('ROOM', 200, 150, 2);
    const xs = pts.map((p) => p[0]);
    expect(Math.round((Math.min(...xs) + Math.max(...xs) + 1) / 2)).toBe(200);
    expect(new Set(pts.map((p) => `${p[0]},${p[1]}`)).size).toBe(pts.length);
  });
});

describe('room names along y, in tiny lines and on plates (PPL-03)', () => {
  it('along y the words climb: one pixel up for every two across', () => {
    const pts = decalPixels('II', 100, 100, 1, 'y');
    const top = (list: Array<[number, number]>): number => Math.min(...list.map((p) => p[1]));
    expect(top(pts.filter(([x]) => x >= 100)) - top(pts.filter(([x]) => x < 100))).toBe(-3);
  });

  it('sets tiny names in two lines, centred on their spot', () => {
    const pts = tinyDecalPixels('Mail & print', 200, 150, 'x');
    const ys = pts.map((p) => p[1]);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(10);
    const xs = pts.map((p) => p[0]);
    expect(Math.abs((Math.min(...xs) + Math.max(...xs)) / 2 - 200)).toBeLessThanOrEqual(2);
  });

  it('hangs a high plate from two rods, and puts its ink inside the plate', () => {
    const low = platePixels('Archive', 300, 200, 'x');
    const high = platePixels('Archive', 300, 200, 'x', 36);
    expect(low.rods).toEqual([]);
    expect(high.rods).toHaveLength(2);
    const cols = new Map(high.columns.map(([x, y, h]) => [x, [y, h] as const]));
    for (const [x, y] of high.ink) {
      const [top, h] = cols.get(x)!;
      expect(y).toBeGreaterThan(top);
      expect(y).toBeLessThan(top + h);
    }
  });
});
