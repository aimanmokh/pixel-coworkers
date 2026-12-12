import { describe, expect, it } from 'vitest';
import { fadeAlpha, runsOf, THICK, type WallCell } from '../src/web/iso-walls';

const cell = (x: number, y: number, axis: 'x' | 'y', paint = '#eeeeee', kind: 'wall' | 'glass' = 'wall'): WallCell => ({ x, y, axis, kind, paint });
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
});

describe('see-through wall edges (UI-18)', () => {
  it('fade in over a few columns instead of cutting a hard-edged window', () => {
    const span: [number, number][] = [[100, 122]];
    expect(fadeAlpha(99, span)).toBe(1);
    expect(fadeAlpha(122, span)).toBe(1);
    expect(fadeAlpha(100, span)).toBeGreaterThan(fadeAlpha(102, span));
    expect(fadeAlpha(102, span)).toBeGreaterThan(fadeAlpha(110, span));
    expect(fadeAlpha(110, span)).toBeCloseTo(0.35);
    expect(fadeAlpha(121, span)).toBe(fadeAlpha(100, span));
  });
});

