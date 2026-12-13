import { describe, expect, it } from 'vitest';
import { BUILDING, TREES } from '../src/web/street-layout';
import { groundPoint, isoPoint, WALL_H } from '../src/web/iso-proj';
import { SPRITES } from '../src/web/sprites/index';

/**
 * FRONT-01 (client): a tree behind the tall walls showed only its trunk, rising from the wall top
 * like a pole on the roof. A tree whose picture crosses the building must show its foot on the
 * lawn, clear of the wall top.
 */

/** The drawn (opaque) box of a sprite frame around its anchor: [left, top, right, bottom] in px. */
function spriteBox(name: string): [number, number, number, number] {
  const s = SPRITES.get(name)!;
  const rows = s.frames[0]!;
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    [l, t, r, b] = [Math.min(l, x), Math.min(t, y), Math.max(r, x + 1), Math.max(b, y + 1)];
  }));
  return [l - s.anchor[0], t - s.anchor[1], r - s.anchor[0], b - s.anchor[1]];
}

/** The top of the tall walls (the left wall along x = x0, the back one along y = y0) at screen x, or null past them. */
function wallTop(sx: number): number | null {
  const [lx] = isoPoint(BUILDING.x0, BUILDING.y1 + 1);
  const [cx, cy] = isoPoint(BUILDING.x0, BUILDING.y0);
  const [rx] = isoPoint(BUILDING.x1 + 1, BUILDING.y0);
  if (sx < lx || sx > rx) return null;
  // Both walls rise from the back corner: down-left along the left wall, down-right along the back one.
  return cy + Math.abs(sx - cx) / 2 - WALL_H;
}

const behindBuilding = (x: number, y: number): boolean => x < BUILDING.x0 || y < BUILDING.y0;
/** The foot must stand this far below the wall top on screen to read as on the lawn beyond. */
const FOOT_CLEAR = 16;

describe('trees beside and behind the building', () => {
  it('never cross the building unless their foot shows on the lawn', () => {
    for (const name of ['iso-tree', 'iso-tree-b', 'iso-tree-bare', 'iso-tree-blossom']) {
      const [l, , r, b] = spriteBox(name);
      for (const t of TREES.filter((tr) => behindBuilding(tr.x, tr.y))) {
        const [gx, gy] = groundPoint(t.x, t.y);
        const tops = [gx + l, gx, gx + r].map(wallTop).filter((v): v is number => v !== null);
        const crosses = tops.some((top) => gy + b > top);
        if (!crosses) continue;
        const [fx, fy] = groundPoint(t.x + 0.5, t.y + 0.5);
        const top = wallTop(fx);
        expect(top === null || fy < top - FOOT_CLEAR, `${name} at ${t.x},${t.y}: foot ${fy} under the wall top ${top}`).toBe(true);
      }
    }
  });

  it('stands the trees on the building\'s left well out on the lawn', () => {
    const left = TREES.filter((t) => t.x < BUILDING.x0 && t.y <= BUILDING.y1);
    expect(left.length).toBeGreaterThanOrEqual(3);
    for (const t of left) expect(BUILDING.x0 - t.x, `tree at ${t.x},${t.y}`).toBeGreaterThanOrEqual(9);
  });
});
