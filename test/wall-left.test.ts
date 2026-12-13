import { describe, expect, it } from 'vitest';
import type { Sprite } from '../src/web/sprites/format';
import { leftWallVariant, LEFT_WALL_SPRITES } from '../src/web/wall-left-sprites';
import { SPRITES } from '../src/web/sprites';

/** A 4-wide back-wall plate: its top edge steps down one pixel every two across (the back wall's slope). Lit edge 'l' on the left, shade 'd' on the right. */
const plate: Sprite = {
  name: 'plate',
  anchor: [2, 3],
  frames: [['ll..', 'llmd', 'llmd', '..md']],
};

describe('back-wall art hung on the left wall (ENG-06)', () => {
  it('re-steps the art up the left wall instead of mirroring it, so the light stays on the left', () => {
    const left = leftWallVariant(plate, 'plate-left');
    expect(left.frames[0]).toEqual(['....', '..md', 'llmd', 'llmd', 'll..', '....']);
    expect(left.anchor).toEqual([2, 3]);
  });

  it('keeps the anchor column where it was', () => {
    const wide: Sprite = { name: 'w', anchor: [0, 1], frames: [['aabb', 'aabb']] };
    const left = leftWallVariant(wide, 'w-left');
    expect(left.frames[0]).toEqual(['..bb', '..bb', 'aa..', 'aa..']);
    expect(left.anchor).toEqual([0, 3]);
  });

  it('makes a left-wall variant of each hung sprite', () => {
    for (const name of ['iso-status-board', 'iso-wall-clock', 'iso-wall-frame', 'iso-poster']) {
      expect(LEFT_WALL_SPRITES).toContain(name);
      expect(SPRITES.get(`${name}-left`), name).toBeDefined();
    }
  });
});
