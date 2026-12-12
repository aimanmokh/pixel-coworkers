import { describe, expect, it } from 'vitest';
import { validate, type Sprite, type SpriteSet } from '../src/web/sprites/format';
import { FURNI_INTERIOR } from '../src/web/sprites/furni-interior';
import { FURNI_INTERIOR_2 } from '../src/web/sprites/furni-interior-2';
import { FURNI_INTERIOR_HAND } from '../src/web/sprites/furni-interior-hand';

const SETS: readonly SpriteSet[] = [FURNI_INTERIOR, FURNI_INTERIOR_2, FURNI_INTERIOR_HAND];

/** Floor pieces and their footprints (w along x, h along y). */
const FLOOR: Readonly<Record<string, readonly [number, number]>> = {
  'iso-boardroom-table': [6, 2],
  'iso-chair-exec': [1, 1],
  'iso-credenza': [3, 1],
  'iso-tv-stand': [1, 2],
  'iso-tv-stand-y': [2, 1],
  'iso-lockers': [4, 1],
  'iso-lockers-side': [1, 4],
  'iso-cooling-cabinet': [1, 1],
  'iso-sorting-counter': [2, 1],
  'iso-parcel-boxes': [1, 1],
  'iso-bins-recycle': [1, 1],
  'iso-bookcase': [3, 1],
  'iso-bookcase-side': [1, 3],
  'iso-desk-back': [3, 1],
  'iso-canteen-table-2': [2, 1],
  'iso-canteen-bench-2': [2, 1],
  'iso-sofa-back': [3, 1],
  'iso-sofa-side': [1, 3],
  'iso-archive-row': [4, 1],
  'iso-checkout-desk': [3, 1],
  'iso-drawing-desk': [2, 1],
  'iso-material-shelf': [3, 1],
  'iso-logo-wall': [4, 1],
  'iso-pergola': [4, 3],
  'iso-bistro-table': [1, 1],
  'iso-ledge': [3, 1],
  'iso-study-desk': [2, 1],
  'iso-meeting-table-2x1': [2, 1],
  'iso-huddle-table': [1, 1],
};
const WALL = ['iso-wall-art', 'iso-wall-art-y'];
/** Drop-in siblings: same frame size, anchor and frame count as the hand-drawn piece. */
const SIBLINGS: Readonly<Record<string, readonly [number, number, number, number, number]>> = {
  'iso-chair-exec': [32, 36, 16, 25, 2],
  'iso-desk-back': [64, 56, 16, 25, 3],
  'iso-sofa-back': [64, 54, 16, 21, 1],
};

const byName = new Map<string, Sprite>(SETS.flatMap((s) => s.sprites.map((sp) => [sp.name, sp] as const)));

/** Most pixels an opaque pixel lies outside the footprint's columns. */
function overhang(s: Sprite, w: number, h: number): number {
  const ax = s.anchor[0];
  let worst = 0;
  for (const frame of s.frames)
    for (const row of frame)
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '.' || row[x] === '*') continue;
        const rel = x - ax;
        worst = Math.max(worst, -h * 16 - rel, rel - (w * 16 - 1));
      }
  return worst;
}

describe('interior sprites (judge phase A2)', () => {
  it('every set validates against its palette', () => {
    for (const set of SETS) expect(validate(set, set.palette!)).toEqual([]);
  });

  it('every listed sprite exists, once', () => {
    const names = SETS.flatMap((s) => s.sprites.map((sp) => sp.name));
    expect(new Set(names).size).toBe(names.length);
    for (const n of [...Object.keys(FLOOR), ...WALL]) expect(byName.has(n), n).toBe(true);
  });

  it.each(Object.entries(FLOOR))('%s: anchor on the north corner and inside its footprint columns', (name, [w, h]) => {
    const s = byName.get(name)!;
    expect(s.anchor[0]).toBe(h * 16);
    expect(overhang(s, w, h)).toBeLessThanOrEqual(2);
  });

  it.each(Object.entries(SIBLINGS))('%s drops in for its hand-drawn sibling', (name, [w, h, ax, ay, n]) => {
    const s = byName.get(name)!;
    expect([s.frames[0]![0]!.length, s.frames[0]!.length, s.anchor[0], s.anchor[1], s.frames.length]).toEqual([w, h, ax, ay, n]);
  });

  it('uses no reserved status keys', () => {
    for (const s of byName.values()) for (const f of s.frames) for (const row of f) expect(row, s.name).not.toMatch(/[12345V]/);
  });
});
