import { describe, expect, it } from 'vitest';
import { hides } from '../src/web/iso-fade';
import { glassLook, paneLook, runsOf, THICK, wallCapPaint, type WallCell } from '../src/web/iso-walls';
import { wallSegments } from '../src/core/office';

const cell = (x: number, y: number, axis: 'x' | 'y', paint = '#eeeeee', kind: WallCell['kind'] = 'wall'): WallCell => ({ x, y, axis, kind, paint });
const keys = (cells: readonly { x: number; y: number }[]): Set<string> => new Set(cells.map((c) => `${c.x},${c.y}`));
const mid = 0.5 - THICK / 2;

describe('interior wall runs', () => {
  it('joins a straight run across room-paint changes, keeping each tile its paint', () => {
    const runs = runsOf([cell(2, 5, 'x', '#aaaaaa'), cell(3, 5, 'x', '#bbbbbb'), cell(4, 5, 'x', '#bbbbbb')], mid);
    expect(runs).toHaveLength(1);
    expect(runs[0]!.paints).toEqual(['#aaaaaa', '#bbbbbb', '#bbbbbb']);
    expect(runs[0]!.box).toEqual([2, 5 + mid, 5, 5 + mid + THICK]);
  });

  it('keeps walls and glass apart', () => {
    expect(runsOf([cell(2, 5, 'x'), cell(3, 5, 'x', '#eeeeee', 'glass')], mid)).toHaveLength(2);
  });

  it('runs into a crossing wall at a T-junction instead of stopping short', () => {
    const side = [cell(8, 2, 'y'), cell(8, 3, 'y')];
    const front = [cell(7, 4, 'x'), cell(8, 4, 'x'), cell(9, 4, 'x')];
    const all = keys([...side, ...front]);
    const [run] = runsOf(side, mid, all);
    expect(run!.box[3]).toBeCloseTo(4.5 + THICK / 2);
    expect(run!.open).toEqual([true, false]);
  });

  it('puts a jamb on each side of a doorway', () => {
    const cells = [cell(1, 6, 'x'), cell(2, 6, 'x'), cell(5, 6, 'x')];
    const doors = keys([cell(3, 6, 'x'), cell(4, 6, 'x')]);
    const runs = runsOf(cells, mid, keys([...cells, ...[...doors].map((k) => ({ x: Number(k.split(',')[0]), y: 6 }))]), doors);
    expect(runs.map((r) => r.jamb)).toEqual([[false, true], [true, false]]);
    expect(runs.every((r) => r.open.every(Boolean))).toBe(true);
  });

  it('keeps frosted glass a run of its own', () => {
    expect(runsOf([cell(2, 5, 'x', '#eeeeee', 'glass'), cell(3, 5, 'x', '#eeeeee', 'frosted')], mid)).toHaveLength(2);
  });
});

const alpha = (rgba: string): number => Number(rgba.slice(rgba.lastIndexOf(',') + 1, -1));

describe('glass partitions', () => {
  it('frosts the boardroom partition so the lobby cannot see in, but keeps a clear band at the top', () => {
    const frosted = glassLook('frosted', false);
    expect(alpha(frosted.face)).toBeGreaterThanOrEqual(0.8);
    expect(alpha(frosted.band)).toBeLessThan(0.5);
    expect(frosted.bandFrom).toBeGreaterThan(0);
  });

  it('leaves clear glass clear, with no band', () => {
    const clear = glassLook('glass', false);
    expect(alpha(clear.face)).toBeLessThan(0.5);
    expect(clear.bandFrom).toBe(0);
  });

  it('glows warm while the room behind it is in use', () => {
    expect(glassLook('frosted', true).face).not.toEqual(glassLook('frosted', false).face);
  });

  it('marks the lobby | boardroom partition as frosted in the shell', async () => {
    const { MAIN_SHELL } = await import('../src/core/floors/main');
    const walls = wallSegments(MAIN_SHELL.wallRuns, MAIN_SHELL.doorways);
    const lobby = MAIN_SHELL.rooms.find((r) => r.name === 'Lobby')!.rect;
    const board = MAIN_SHELL.rooms.find((r) => r.name === 'Boardroom')!.rect;
    const shared = walls.filter((w) => w.y === lobby.y - 1 && w.x >= Math.max(lobby.x, board.x) && w.x < Math.min(lobby.x + lobby.w, board.x + board.w));
    expect(shared.length).toBeGreaterThan(0);
    for (const w of shared) expect(w.kind, `${w.x},${w.y}`).toBe('frosted');
  });
});

describe('facade window panes', () => {
  it('show the sky by day, whatever is behind them', () => {
    expect(paneLook(false, true)).toEqual(paneLook(false, false));
    expect(paneLook(false, false).glint).not.toBe('');
  });

  it('glow warm at night where the room behind is in use, and stay dim where it is empty', () => {
    const lit = paneLook(true, true);
    const dark = paneLook(true, false);
    expect(lit.face).not.toEqual(dark.face);
    expect(lit.face).not.toEqual(paneLook(false, true).face);
    expect(dark.glint).toBe('');
  });
});

describe('facade glass at night follows the room lights (FRONT-08)', () => {
  it('glows warm, if softer, behind an empty room whose lights are on; only a dark room shows a dim pane', () => {
    const used = paneLook(true, true, true);
    const on = paneLook(true, false, true);
    const off = paneLook(true, false, false);
    expect(on.face).not.toEqual(off.face);
    expect(on.face).not.toEqual(used.face);
    expect(off).toEqual(paneLook(true, false));
  });

  it('lights the shell\'s front glazing wherever an indoor room is behind it', async () => {
    const { facadeNightLook } = await import('../src/web/iso-shell');
    const look = facadeNightLook(new Set());
    expect(look.length).toBeGreaterThan(0);
    const windows = look.flatMap((l) => l.on.filter((_, i) => l.glazed[i]));
    expect(windows.length).toBeGreaterThan(8);
    expect(windows.every(Boolean), 'every facade window has its room lit behind it at night').toBe(true);
  }, 60_000);
});

describe('wall caps (round 2: no dashed black-and-white cap)', () => {
  const lum = (hex: string): number => {
    const n = parseInt(hex.slice(1, 7), 16);
    return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  };

  it('draws a solid light cap: its back edge is light, never dark ink', () => {
    const p = wallCapPaint();
    expect(lum(p.back)).toBeGreaterThan(200);
    expect(lum(p.top)).toBeGreaterThan(200);
  });

  it('sits the cap over a darker under-edge and a lip below it', () => {
    const p = wallCapPaint();
    expect(lum(p.under)).toBeLessThan(lum(p.top) - 60);
    expect(lum(p.lip)).toBeLessThan(lum(p.top));
    expect(lum(p.lip)).toBeGreaterThan(lum(p.under));
  });
});

describe('walls show people through them only where they really cover them (BACK-03)', () => {
  /** An x-run of low wall from x 5 to 8 at y 10, a doorway at x 8. */
  const run = [5, 10 - THICK / 2 + 0.5, 8, 10 + THICK / 2 + 0.5] as const;
  const wallPx = 29;

  it('covers someone just behind the run', () => {
    expect(hides(run, wallPx, null, { x: 6.5, y: 9.8, room: 'Library' })).toBe(true);
  });

  it('never covers someone standing in the doorway beside its end', () => {
    expect(hides(run, wallPx, null, { x: 8.5, y: 10.2, room: 'Library' })).toBe(false);
    expect(hides(run, wallPx, null, { x: 8.5, y: 9.6, room: 'Library' })).toBe(false);
  });

  it('never covers someone on its near side', () => {
    expect(hides(run, wallPx, null, { x: 6.5, y: 11.2, room: 'Engineering' })).toBe(false);
  });
});
