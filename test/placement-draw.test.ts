import { describe, expect, it } from 'vitest';
import type { Furniture } from '../src/core/office';
import { underPergola } from '../src/web/iso-canteen';
import { turnedLook } from '../src/web/iso-furniture';

const f = (kind: Furniture['kind'], x: number, y: number, w: number, h: number): Furniture => ({ kind, rect: { x, y, w, h } });

describe('terrace parasols (round 2: an umbrella under the pergola)', () => {
  const pergola = [f('pergola', 37, 4, 4, 3)];

  it('are left furled away for a table under the pergola or a tile from it', () => {
    expect(underPergola(38, 5, pergola)).toBe(true);
    expect(underPergola(38, 3, pergola)).toBe(true);
  });

  it('open for a table out in the open', () => {
    expect(underPergola(38, 1, pergola)).toBe(false);
    expect(underPergola(33, 5, pergola)).toBe(false);
  });
});

describe('filing rows end-on to the camera (round 2: archive aisles)', () => {
  it('mirror the x-long row for a row long along y, swapping its lit and shaded faces back', () => {
    const look = turnedLook(f('archiveRow', 26, 2, 1, 4))!;
    expect(look.flip).toBe(true);
    expect(look.dx).toBe(1);
    expect(Object.keys(look.recolor).sort()).toEqual(['h', 'i']);
  });

  it('leave a row along x as drawn', () => {
    expect(turnedLook(f('archiveRow', 25, 2, 4, 1))).toBeUndefined();
    expect(turnedLook(f('bookcase', 18, 4, 1, 3))).toBeUndefined();
  });
});

describe('the huddle pod door (round 2: the pod has no door)', () => {
  it('opens a 1 m gap in the front glass, on the side facing the lobby', async () => {
    const { podDoorPosts } = await import('../src/web/pod-door');
    const { isoPoint } = await import('../src/web/iso-proj');
    const [[lx, ly], [rx, ry]] = podDoorPosts(22, 18, 5, 5);
    expect(rx - lx).toBeGreaterThanOrEqual(14);
    expect(rx - lx).toBeLessThanOrEqual(18);
    const [, centreY] = isoPoint(24.5, 20.5);
    expect(Math.min(ly, ry)).toBeGreaterThan(centreY);
  });
});

describe('engineering screens (round 2: one CRT among flat screens)', () => {
  it('draws the lead terminal with a flat monitor in the three screen states', async () => {
    const { furnitureSprite } = await import('../src/web/iso-furniture');
    const { SPRITES } = await import('../src/web/sprites/index');
    const name = furnitureSprite(f('terminal', 9, 9, 1, 2))!;
    expect(name).toBe('iso-terminal-flat');
    expect(SPRITES.get(name)!.frames).toHaveLength(3);
  });
});
