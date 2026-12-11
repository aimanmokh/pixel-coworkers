import { describe, expect, it } from 'vitest';
import { Crowd } from '../src/core/crowd';

describe('Crowd', () => {
  it('lets a walker step onto a free tile and blocks the next one from the same tile', () => {
    const c = new Crowd();
    c.place('a', { x: 1, y: 1 });
    c.place('b', { x: 3, y: 1 });
    expect(c.tryStep('a', { x: 2, y: 1 })).toBe(true);
    expect(c.tryStep('b', { x: 2, y: 1 })).toBe(false);
    expect(c.blockerAt({ x: 2, y: 1 }, 'b')).toBe('a');
  });

  it('never lets anyone step onto a tile someone stands on', () => {
    const c = new Crowd();
    c.place('a', { x: 1, y: 1 });
    c.place('b', { x: 2, y: 1 });
    expect(c.tryStep('a', { x: 2, y: 1 })).toBe(false);
  });

  it('frees the old tile on arrival', () => {
    const c = new Crowd();
    c.place('a', { x: 1, y: 1 });
    c.tryStep('a', { x: 2, y: 1 });
    c.arrive('a', { x: 2, y: 1 });
    expect(c.tryStep('b', { x: 1, y: 1 })).toBe(true);
    expect(c.isOccupied({ x: 2, y: 1 }, 'b')).toBe(true);
  });

  it('forgets everything about someone who leaves', () => {
    const c = new Crowd();
    c.place('a', { x: 1, y: 1 });
    c.tryStep('a', { x: 2, y: 1 });
    c.release('a');
    expect(c.isOccupied({ x: 1, y: 1 }, 'z')).toBe(false);
    expect(c.isOccupied({ x: 2, y: 1 }, 'z')).toBe(false);
  });

  it('allows several people to share a tile only when explicitly forced', () => {
    const c = new Crowd();
    c.place('a', { x: 1, y: 1 });
    c.force('b', { x: 1, y: 1 });
    expect(c.isOccupied({ x: 1, y: 1 }, 'z')).toBe(true);
  });
});
