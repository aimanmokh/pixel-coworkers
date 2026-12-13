import { describe, expect, it } from 'vitest';
import { GARDEN_LIGHTS, PLAZA, SITE_PATHS, SITE_PIECES, SITE_TREES, TREE_OFF } from '../src/web/site-garden';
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
  it('centres the benches on the plaza and leaves its corners clear of bushes (SITE-10, SITE-11)', () => {
    const benches = SITE_PIECES.filter((g) => g.name === 'iso-bench');
    for (const row of new Set(benches.map((b) => b.y))) {
      const xs = benches.filter((b) => b.y === row).map((b) => b.x);
      expect((Math.min(...xs) + Math.max(...xs) + 1) / 2, `bench row ${row}`).toBe(PLAZA.x + PLAZA.w / 2);
    }
    const corners = [[PLAZA.x, PLAZA.y], [PLAZA.x + PLAZA.w - 1, PLAZA.y], [PLAZA.x, PLAZA.y + PLAZA.h - 1], [PLAZA.x + PLAZA.w - 1, PLAZA.y + PLAZA.h - 1]];
    for (const [x, y] of corners) expect(SITE_PIECES.some((g) => g.name === 'iso-bush-flower' && g.x === x && g.y === y), `bush at ${x},${y}`).toBe(false);
  });

  it('lights the walk with bollards every 6 tiles or so and the plaza with two lamps (SITE-02)', () => {
    const bollards = GARDEN_LIGHTS.filter((l) => l.kind === 'bollard').map((l) => l.y).sort((a, b) => a - b);
    const walk = SITE_PATHS[0]!;
    expect(bollards.length).toBeGreaterThanOrEqual(6);
    for (let i = 1; i < bollards.length; i++) expect(bollards[i]! - bollards[i - 1]!).toBeLessThanOrEqual(7);
    expect(bollards[0]! - walk.y).toBeLessThanOrEqual(6);
    expect(walk.y + walk.h - bollards.at(-1)!).toBeLessThanOrEqual(6);
    const lamps = GARDEN_LIGHTS.filter((l) => l.kind === 'lamp');
    expect(lamps).toHaveLength(2);
    for (const l of lamps) expect(l.x >= PLAZA.x && l.x < PLAZA.x + PLAZA.w && l.y >= PLAZA.y && l.y < PLAZA.y + PLAZA.h).toBe(true);
  });

  it('stands every garden light on its own tile, off the walk, clear of planting and trees', () => {
    const taken = new Set([...SITE_PIECES.flatMap((g) => Array.from({ length: g.w }, (_, i) => `${g.x + i},${g.y}`)), ...SITE_TREES.map((t) => `${t.x},${t.y}`)]);
    const walk = SITE_PATHS[0]!;
    for (const l of GARDEN_LIGHTS) {
      expect(taken.has(`${l.x},${l.y}`), `${l.kind} at ${l.x},${l.y}`).toBe(false);
      expect(l.x >= walk.x && l.x < walk.x + walk.w, `${l.kind} on the walk`).toBe(false);
    }
  });
});

describe('the way from the building into the garden (SITE-09)', () => {
  it('paves a path from a side door in the plan across the lawn to the walk, and none without one', async () => {
    const { sitePaths } = await import('../src/web/site-garden');
    const { MAIN_SHELL } = await import('../src/core/floors/main');
    const right = Math.max(...MAIN_SHELL.outline.map((r) => r.x + r.w - 1));
    const base = sitePaths({ ...MAIN_SHELL, doorways: [], gates: [] });
    const withDoor = sitePaths({ ...MAIN_SHELL, gates: [], doorways: [...MAIN_SHELL.doorways, { x: right, y: 12 }, { x: right, y: 13 }] });
    expect(withDoor.length).toBe(base.length + 1);
    const link = withDoor.at(-1)!;
    expect(link.x).toBe(right + 2);
    expect(link.x + link.w).toBe(base[0]!.x);
    expect([link.y, link.h]).toEqual([12, 2]);
  }, 60_000);

  it('paves a path from the terrace\'s garden gate in the plan to the walk', async () => {
    const { MAIN_SHELL } = await import('../src/core/floors/main');
    const gates = (MAIN_SHELL.gates ?? []).filter((g) => g.face === 'right');
    expect(gates.length).toBeGreaterThan(0);
    const walk = SITE_PATHS[0]!;
    for (const g of gates) {
      for (let x = g.x + 1; x < walk.x; x++) expect(groundKind(x, g.y), `gate path at ${x},${g.y}`).toBe('paving');
      expect(walk.y <= g.y && g.y < walk.y + walk.h, 'the walk reaches the gate row').toBe(true);
    }
  });

  it('paves one link per run of openings, so a gate and a side door far apart get two links', async () => {
    const { sitePaths } = await import('../src/web/site-garden');
    const { MAIN_SHELL } = await import('../src/core/floors/main');
    const right = Math.max(...MAIN_SHELL.outline.map((r) => r.x + r.w - 1));
    const base = sitePaths({ ...MAIN_SHELL, doorways: [], gates: [] });
    const both = sitePaths({ ...MAIN_SHELL, doorways: [{ x: right, y: 20 }], gates: [{ x: right, y: 3, face: 'right' }] });
    expect(both.length).toBe(base.length + 2);
    expect(both.slice(-2).map((l) => [l.y, l.h])).toEqual([[3, 1], [20, 1]]);
  }, 60_000);
});
