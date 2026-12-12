import { describe, expect, it } from 'vitest';
import { nearSpot, pinched } from '../src/web/near-spot';

const grid = (blocked: string[]) => (x: number, y: number): boolean => blocked.includes(`${x},${y}`);

describe('where to stand next to someone (UI-17)', () => {
  it('calls a tile squeezed between two pieces on one axis pinched', () => {
    const b = grid(['4,5', '6,5']);
    expect(pinched({ x: 5, y: 5 }, b)).toBe(true);
    expect(pinched({ x: 5, y: 6 }, b)).toBe(false);
    expect(pinched({ x: 5, y: 5 }, grid(['5,4', '5,6']))).toBe(true);
    expect(pinched({ x: 5, y: 5 }, grid(['4,5', '5,6']))).toBe(false);
  });

  it('prefers an open spot over a nearer one wedged between armchairs', () => {
    const b = grid(['4,5', '6,5']);
    const spots = [{ x: 5, y: 5, face: 'up' as const }, { x: 5, y: 8, face: 'up' as const }];
    expect(nearSpot(spots, { x: 5, y: 4 }, b)).toEqual(spots[1]);
  });

  it('still uses a pinched spot when nothing else is free, and the nearest otherwise', () => {
    const b = grid(['4,5', '6,5']);
    expect(nearSpot([{ x: 5, y: 5, face: 'up' as const }], { x: 0, y: 0 }, b)).toEqual({ x: 5, y: 5, face: 'up' });
    const open = [{ x: 9, y: 9, face: 'up' as const }, { x: 2, y: 2, face: 'left' as const }];
    expect(nearSpot(open, { x: 1, y: 1 }, b)).toEqual(open[1]);
    expect(nearSpot([], { x: 1, y: 1 }, b)).toBeUndefined();
  });
});
