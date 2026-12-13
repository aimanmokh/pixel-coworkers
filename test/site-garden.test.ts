import { describe, expect, it } from 'vitest';
import { PLAZA, SITE_PATHS, SITE_PIECES, SITE_TREES, TREE_OFF } from '../src/web/site-garden';
import { BUILDING, groundKind, PAVEMENT } from '../src/web/street-layout';

const onPath = (x: number, y: number): boolean => SITE_PATHS.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);

describe('the garden beside the building', () => {
  it('lies on the open site to the right of the building, between its back and the street', () => {
    for (const g of [...SITE_PIECES, ...SITE_TREES]) {
      expect(g.x, `${'name' in g ? g.name : 'tree'} at ${g.x},${g.y}`).toBeGreaterThan(BUILDING.x1 + 1);
      expect(g.y).toBeLessThan(PAVEMENT.from);
    }
  });

  it('paves a walk in from the pavement and a branch out to the plaza', () => {
    const walk = SITE_PATHS[0]!;
    expect(walk.y + walk.h).toBe(PAVEMENT.from);
    expect(groundKind(walk.x, PAVEMENT.from - 1)).toBe('paving');
    expect(groundKind(PLAZA.x + 1, PLAZA.y + 1)).toBe('paving');
    // The branch meets both the walk and the plaza.
    const branch = SITE_PATHS[1]!;
    expect(branch.x).toBe(walk.x + walk.w);
    expect(branch.x + branch.w).toBe(PLAZA.x);
  });

  it('keeps trees in the lawn, never on a path, and far enough out that no canopy covers the building', () => {
    for (const t of SITE_TREES) {
      expect(groundKind(t.x, t.y), `tree at ${t.x},${t.y}`).toBe('grass');
      expect(t.x - BUILDING.x1).toBeGreaterThanOrEqual(TREE_OFF);
    }
  });

  it('never stands a hedge, bed or bush on the walk, and sits the benches on the plaza', () => {
    for (const g of SITE_PIECES) {
      if (g.name === 'iso-bench') expect(onPath(g.x, g.y), `bench at ${g.x},${g.y}`).toBe(true);
      else for (let i = 0; i < g.w; i++) expect(onPath(g.x + i, g.y) && !(g.x + i >= PLAZA.x && g.x + i < PLAZA.x + PLAZA.w && g.y >= PLAZA.y && g.y < PLAZA.y + PLAZA.h), `${g.name} at ${g.x + i},${g.y}`).toBe(false);
    }
  });

  it('puts no two pieces of planting on one tile', () => {
    const tiles = SITE_PIECES.flatMap((g) => Array.from({ length: g.w }, (_, i) => `${g.x + i},${g.y}`));
    const trees = SITE_TREES.map((t) => `${t.x},${t.y}`);
    expect(new Set([...tiles, ...trees]).size).toBe(tiles.length + trees.length);
  });
  it('stands no tree in the screen column of a clump or bed it would cover or crowd (SITE-01)', () => {
    // On screen a thing stands in column x - y and sits deeper the larger x + y. A tree whose
    // column is within 3 of a low piece's covers it with its canopy (up to 16 deeper) or has its
    // trunk hidden behind it (up to 4 shallower).
    const low = SITE_PIECES.filter((g) => g.name === 'iso-bush-flower' || g.name === 'iso-planter-long');
    for (const t of SITE_TREES) {
      for (const g of low) {
        for (let i = 0; i < g.w; i++) {
          const dc = t.x - t.y - (g.x + i - g.y);
          const dd = t.x + t.y - (g.x + i + g.y);
          expect(Math.abs(dc) >= 3 || dd >= 16 || dd <= -4, `tree ${t.x},${t.y} over ${g.name} at ${g.x + i},${g.y}`).toBe(true);
        }
      }
    }
  });
});

