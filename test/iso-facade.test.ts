import { describe, expect, it } from 'vitest';
import { facadeCells, isBayWindow } from '../src/web/iso-facade';
import { runsOf, THICK } from '../src/web/iso-walls';

/** A 12 x 6 box (x 1..12, y 2..7) with a shop front on x 5..8 and the door at (6, 7). */
const inside = (x: number, y: number): boolean => x >= 1 && x <= 12 && y >= 2 && y <= 7;
const opts = { inside, outdoor: () => false, storefront: (x: number, y: number) => y === 7 && x >= 5 && x <= 8, doors: [{ x: 6, y: 7 }], paint: () => '#eeeeee' };

describe('the cut-away facade', () => {
  it('puts windows in the middle two tiles of every 4-tile bay', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(isBayWindow)).toEqual([false, true, true, false, false, true, true, false]);
  });

  it('walls the front and right edges, never the back ones', () => {
    const cells = facadeCells(opts);
    expect(cells.filter((c) => c.axis === 'x').every((c) => c.y === 7)).toBe(true);
    expect(cells.filter((c) => c.axis === 'y').every((c) => c.x === 12)).toBe(true);
  });

  it('glazes the shop front full height and leaves the doorway open', () => {
    const front = facadeCells(opts).filter((c) => c.axis === 'x');
    expect(front.find((c) => c.x === 6)).toBeUndefined();
    expect(front.filter((c) => c.kind === 'glass').map((c) => c.x)).toEqual([5, 7, 8]);
  });

  it('puts sill-and-window bays on the rest', () => {
    const front = facadeCells(opts).filter((c) => c.axis === 'x' && c.kind === 'wall');
    expect(front.filter((c) => c.glazed).map((c) => c.x)).toEqual([2, 3, 10, 11]);
  });

  it('carries each tile\'s glazing through to the joined run, on the outer edge of the tiles', () => {
    const front = facadeCells(opts).filter((c) => c.axis === 'x' && c.kind === 'wall' && c.x <= 4);
    const [run] = runsOf(front, 1 - THICK);
    expect(run!.glazed).toEqual([false, true, true, false]);
    expect(run!.box[1]).toBeCloseTo(8 - THICK);
  });

  it('leaves open-air rooms to their railings', () => {
    expect(facadeCells({ ...opts, outdoor: (x) => x >= 11 }).some((c) => c.x >= 11)).toBe(false);
  });
});
