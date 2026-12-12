import { describe, expect, it } from 'vitest';
import { SPRITES } from '../src/web/sprites/index';

describe('summer pavements (round 2: a snow-like white speckle)', () => {
  it('carry no lone near-white glint pixels on the pavement slabs', () => {
    for (const name of ['iso-sidewalk', 'iso-kerb', 'iso-kerb-far']) {
      for (const frame of SPRITES.get(name)!.frames) {
        for (const row of frame) expect(row, name).not.toMatch(/[hi]g[hi]/);
      }
    }
  });
});
