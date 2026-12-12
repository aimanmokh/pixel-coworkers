import { describe, expect, it } from 'vitest';
import { BACK_WALL_T, closeAtFacade, facadeCells, facadeRunsOf, isBayWindow, spillCells, windowFrames } from '../src/web/iso-facade';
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
    const [run] = runsOf(front, 1);
    expect(run!.glazed).toEqual([false, true, true, false]);
    expect(run!.box[1]).toBeCloseTo(8);
  });

  it('leaves open-air rooms to their railings', () => {
    expect(facadeCells({ ...opts, outdoor: (x) => x >= 11 }).some((c) => c.x >= 11)).toBe(false);
  });

  it('stands outside the footprint, so nothing on an edge tile runs into it', () => {
    const runs = facadeRunsOf(facadeCells(opts), opts.doors, inside);
    for (const r of runs.filter((q) => q.axis === 'x')) expect(r.box[1]).toBeCloseTo(8);
    for (const r of runs.filter((q) => q.axis === 'y')) expect(r.box[0]).toBeCloseTo(13);
  });

  it('closes the outer corners: the front reaches over the side wall and the back wall', () => {
    const runs = facadeRunsOf(facadeCells(opts), opts.doors, inside);
    const front = runs.filter((r) => r.axis === 'x' && r.kind === 'wall');
    expect(Math.max(...front.map((r) => r.box[2]))).toBeCloseTo(13 + THICK);
    expect(Math.min(...front.map((r) => r.box[0]))).toBeCloseTo(1 - BACK_WALL_T);
    const side = runs.find((r) => r.axis === 'y')!;
    expect(side.box[1]).toBeCloseTo(2 - BACK_WALL_T);
    expect(side.box[3]).toBeCloseTo(8);
  });
});

describe('interior walls meeting the facade', () => {
  it('stop flush at the facade without an end outline', () => {
    const run = { axis: 'x' as const, kind: 'wall' as const, box: [5, 4.41, 13, 4.59] as const, paints: Array(8).fill('#eee'), from: 5, open: [true, true] as const, jamb: [false, false] as const };
    const closed = closeAtFacade(run, inside);
    expect(closed.open).toEqual([true, false]);
    expect(closed.box).toEqual(run.box);
  });

  it('leave walls that stop inside the building alone', () => {
    const run = { axis: 'y' as const, kind: 'wall' as const, box: [6.41, 3, 6.59, 5] as const, paints: ['#eee', '#eee'], from: 3, open: [true, true] as const, jamb: [false, false] as const };
    expect(closeAtFacade(run, inside)).toEqual(run);
  });
});

describe('the right-hand facade on the main floor', () => {
  it('gives each room one window centred between its walls, with a pier at every junction and the corner', async () => {
    const { MAIN_SHELL } = await import('../src/core/floors/main');
    const { wallSegments } = await import('../src/core/office');
    const { insideFloor } = await import('../src/core/building');
    const walls = wallSegments(MAIN_SHELL.wallRuns, MAIN_SHELL.doorways).filter((w) => !w.door && w.axis === 'x');
    const terrace = MAIN_SHELL.rooms.find((r) => r.outdoor)!.rect;
    const cells = facadeCells({
      inside: insideFloor,
      outdoor: (x, y) => x >= terrace.x && x < terrace.x + terrace.w && y >= terrace.y && y < terrace.y + terrace.h,
      storefront: () => false,
      doors: [],
      paint: () => '#eeeeee',
      junction: (x, y) => walls.some((w) => w.x === x && w.y === y),
    }, 42, 33);
    const right = cells.filter((c) => c.axis === 'y' && c.glazed).map((c) => c.y);
    expect(right).toEqual([9, 10, 11, 12, 19, 20, 21, 22, 26, 27]);
  });
});

describe('window frames', () => {
  it('posts every window at both ends and between its panes, with one glint per window', () => {
    expect(windowFrames([false, true, true, false, true, true, true, true])).toEqual([
      { start: false, end: false, glint: false },
      { start: true, end: false, glint: true },
      { start: true, end: true, glint: false },
      { start: false, end: false, glint: false },
      { start: true, end: false, glint: true },
      { start: true, end: false, glint: false },
      { start: true, end: false, glint: false },
      { start: true, end: true, glint: false },
    ]);
  });
});

describe('light spilling out of the facade at night', () => {
  it('comes only through glass: window bays, the shop front and the open door, never through piers', () => {
    const cells = facadeCells(opts);
    const spill = spillCells(cells, opts.doors);
    const front = spill.filter((c) => c.axis === 'x').map((c) => c.x);
    expect(front).toEqual([2, 3, 5, 6, 7, 8, 10, 11]);
    expect(spill.filter((c) => c.axis === 'y').every((c) => cells.some((k) => k.axis === 'y' && k.y === c.y && k.glazed))).toBe(true);
  });
});
