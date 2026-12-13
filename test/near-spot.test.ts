import { describe, expect, it } from 'vitest';
import { besideSomeone, nearSpot, pinched, spotFacing } from '../src/web/near-spot';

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

describe('people standing still keep a tile apart (PPL-11)', () => {
  const none = (): boolean => false;
  const at = (tiles: string[]) => (t: { x: number; y: number }): boolean => tiles.includes(`${t.x},${t.y}`);

  it('calls a tile beside someone crowded, but not beside the person it is for', () => {
    expect(besideSomeone({ x: 5, y: 5 }, at(['6,5']))).toBe(true);
    expect(besideSomeone({ x: 5, y: 5 }, at(['6,5']), { x: 6, y: 5 })).toBe(false);
    expect(besideSomeone({ x: 5, y: 5 }, at(['7,5']))).toBe(false);
  });

  it('fans out round a desk instead of bunching on the nearest tile', () => {
    const seat = { x: 5, y: 5 };
    const taken = at(['5,6']);
    const spot = spotFacing(seat, none, (t) => (t.x === seat.x && t.y === seat.y) || taken(t), taken);
    expect(spot).not.toBeNull();
    expect(besideSomeone(spot!, taken, seat)).toBe(false);
  });

  it('still finds a spot when every free one is crowded', () => {
    const seat = { x: 5, y: 5 };
    const blocked = (t: { x: number; y: number }): boolean => Math.abs(t.x - 5) + Math.abs(t.y - 5) > 1;
    const taken = at(['5,6', '4,5', '6,5']);
    expect(spotFacing(seat, blocked, (t) => (t.x === 5 && t.y === 5) || taken(t), taken)).toEqual({ x: 5, y: 4, face: 'down' });
  });

  it('prefers a roomy spot next to someone over a nearer crowded one', () => {
    const spots = [{ x: 5, y: 4, face: 'down' as const }, { x: 4, y: 5, face: 'right' as const }];
    expect(nearSpot(spots, { x: 5, y: 3 }, none, (t) => t.y === 4)).toEqual(spots[1]);
  });
});
