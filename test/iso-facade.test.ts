import { describe, expect, it } from 'vitest';
import { BACK_WALL_T, bayLayout, closeAtFacade, facadeCells, facadeRunsOf, isBayWindow, spillCells, windowFrames } from '../src/web/iso-facade';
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

describe('the facades on the main floor', () => {
  async function mainCells(): Promise<{ cells: ReturnType<typeof facadeCells>; rooms: { name: string; rect: { x: number; y: number; w: number; h: number }; outdoor?: boolean }[]; door: { x: number; y: number } }> {
    const { MAIN_SHELL } = await import('../src/core/floors/main');
    const { wallSegments, COLS, ROWS } = await import('../src/core/office');
    const { insideFloor } = await import('../src/core/building');
    const solid = wallSegments(MAIN_SHELL.wallRuns, MAIN_SHELL.doorways).filter((w) => !w.door);
    const room = (x: number, y: number) => MAIN_SHELL.rooms.find((r) => x >= r.rect.x && x < r.rect.x + r.rect.w && y >= r.rect.y && y < r.rect.y + r.rect.h);
    const door = MAIN_SHELL.entrance!;
    const cells = facadeCells({
      inside: insideFloor,
      outdoor: (x, y) => room(x, y)?.outdoor === true,
      storefront: (x, y) => room(x, y)?.name === 'Lobby' && !insideFloor(x, y + 1),
      doors: [door, { x: door.x + 1, y: door.y }],
      paint: () => '#eeeeee',
      junction: (x, y) => solid.some((w) => w.axis === 'x' && w.x === x && w.y === y),
      frontJunction: (x, y) => solid.some((w) => w.axis === 'y' && w.x === x && w.y === y),
    }, COLS, ROWS);
    return { cells, rooms: [...MAIN_SHELL.rooms], door };
  }
  /** A room's stretch of an edge, less a pier at each end: where its one window goes. */
  const inner = (from: number, len: number): number[] => Array.from({ length: len - 2 }, (_, i) => from + 1 + i);

  it('glazes each room on the right side in centred two-pane windows between its walls, with a pier at every junction and the corner (SITE-15)', async () => {
    const { cells, rooms } = await mainCells();
    const edge = Math.max(...rooms.map((r) => r.rect.x + r.rect.w - 1));
    const expected = rooms.filter((r) => !r.outdoor && r.rect.x + r.rect.w - 1 === edge).flatMap((r) => {
      const terrace = rooms.find((q) => q.outdoor && q.rect.x + q.rect.w - 1 === edge && q.rect.y === r.rect.y);
      const from = terrace ? terrace.rect.y + terrace.rect.h + 1 : r.rect.y;
      const span = inner(from, r.rect.y + r.rect.h - from);
      const layout = bayLayout(span.length);
      return span.filter((_, i) => layout[i]);
    });
    expect(cells.filter((c) => c.axis === 'y' && c.glazed).map((c) => c.y)).toEqual(expected.sort((a, b) => a - b));
  });

  it('glazes the lobby front full height with the door open, and gives the rooms either side one centred window each', async () => {
    const { cells, rooms, door } = await mainCells();
    const front = cells.filter((c) => c.axis === 'x');
    const lobby = rooms.find((r) => r.name === 'Lobby')!.rect;
    expect(front.filter((c) => c.kind === 'glass').map((c) => c.x)).toEqual(inner(lobby.x - 1, lobby.w + 2).filter((x) => x !== door.x && x !== door.x + 1));
    for (const name of ['Mail & print', 'Game lounge']) {
      const r = rooms.find((q) => q.name === name)!.rect;
      const glazed = front.filter((c) => c.kind === 'wall' && c.glazed && c.x >= r.x && c.x < r.x + r.w).map((c) => c.x);
      expect(glazed, name).toEqual(inner(r.x, r.w));
    }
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

describe('a side door into the garden (SITE-09)', () => {
  it('leaves the side facade open where the plan puts a door in it', () => {
    const side = facadeCells({ ...opts, doors: [...opts.doors, { x: 12, y: 4 }, { x: 12, y: 5 }] }).filter((c) => c.axis === 'y');
    expect(side.map((c) => c.y).sort((a, b) => a - b)).toEqual([2, 3, 6, 7]);
  });
});

describe('the side facade keeps one rhythm (SITE-15)', () => {
  const bits = (b: readonly boolean[]): string => b.map((v) => (v ? '#' : '.')).join('');
  it('splits each room\'s glazing into two-pane windows between solid piers, centred in the room', () => {
    expect(bits(bayLayout(5))).toBe('##.##');
    expect(bits(bayLayout(6))).toBe('##..##');
    expect(bits(bayLayout(8))).toBe('##.##.##');
    expect(bits(bayLayout(4))).toBe('.##.');
    expect(bits(bayLayout(3))).toBe('###');
  });

  it('is symmetric about the room\'s middle for any span', () => {
    for (let n = 2; n <= 14; n++) {
      const b = bits(bayLayout(n));
      if (n % 3 === 1 && n > 4) continue;
      expect(b, `span ${n}`).toBe([...b].reverse().join(''));
    }
  });
});

