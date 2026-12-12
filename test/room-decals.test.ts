import { describe, expect, it } from 'vitest';
import { decalPixels } from '../src/web/room-decals';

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
