import { describe, expect, it } from 'vitest';
import { hasErrors, indexIssues, LiveCheck, liveIssues, pieceName, pieceNames, quickIssues, type Timers } from '../src/core/editor/live-check';
import { movePieces } from '../src/core/editor/ops';
import { defaultDoc, streetEdge, type LayoutDoc } from '../src/core/layout-doc';

const doc = defaultDoc();
const desks = doc.furniture.filter((p) => p.kind === 'desk');

describe('piece names', () => {
  it('number pieces of a kind and say which room they are in', () => {
    const names = pieceNames(doc);
    expect(names.get(desks[0]!.id)).toMatch(/^Desk 1 in \w/);
    expect(names.get(desks[1]!.id)).toMatch(/^Desk 2 /);
    expect(pieceName(doc, 'nope')).toBe('A piece that is gone');
  });
});

describe('live issues', () => {
  it('the shipped office has none', () => {
    expect(liveIssues(doc)).toEqual([]);
  });

  it('name pieces instead of quoting world coordinates, in any orientation', () => {
    const a = desks[0]!;
    const b = desks[1]!;
    const stacked = movePieces(doc, [b.id], a.x - b.x, a.y - b.y);
    const turned: LayoutDoc = { ...stacked, orientation: 90 };
    for (const d of [stacked, { ...turned, entrance: streetEdge(turned)[0]! }]) {
      const issues = liveIssues(d);
      expect(issues.length).toBeGreaterThan(0);
      for (const i of issues) expect(i.message).not.toMatch(/\d+,\d+/);
      const overlap = issues.find((i) => i.piece === b.id && /overlaps/.test(i.message));
      expect(overlap?.message).toMatch(/^Desk 2 in .+ overlaps Desk 1 in /);
    }
  });

  it('the quick drag check finds a piece outside, in a doorway or on another', () => {
    const a = desks[0]!;
    const out = movePieces(doc, [a.id], -a.x, 0);
    expect(quickIssues(out, [a.id])[0]?.message).toMatch(/outside the building/);
    const b = desks[1]!;
    const on = movePieces(doc, [b.id], a.x - b.x, a.y - b.y);
    expect(quickIssues(on, [b.id])[0]?.message).toMatch(/overlaps Desk 1/);
    expect(quickIssues(doc, [a.id])).toEqual([]);
  });

  it('indexes issues by piece and tile', () => {
    const index = indexIssues([{ code: 'office', severity: 'error', message: 'x', tiles: [{ x: 1, y: 2 }], piece: 'p1' }]);
    expect(index.byPiece.get('p1')).toHaveLength(1);
    expect(index.tiles.has('1,2')).toBe(true);
    expect(hasErrors([{ code: 'window-hidden', severity: 'warning', message: '', tiles: [] }])).toBe(false);
  });

  it('a full check of the shipped office is quick enough to run after every edit', () => {
    const t0 = performance.now();
    for (let i = 0; i < 5; i++) liveIssues({ ...doc });
    expect((performance.now() - t0) / 5).toBeLessThan(150);
  });
});

describe('LiveCheck', () => {
  function fakeTimers(): Timers & { flush(): void; count(): number } {
    let jobs: (() => void)[] = [];
    return {
      set: (fn) => (jobs.push(fn), fn),
      clear: (h) => void (jobs = jobs.filter((j) => j !== h)),
      flush: () => {
        const run = jobs;
        jobs = [];
        run.forEach((j) => j());
      },
      count: () => jobs.length,
    };
  }

  it('debounces the full check and shows the quick one during a drag', () => {
    const timers = fakeTimers();
    const seen: number[] = [];
    const live = new LiveCheck((i) => seen.push(i.length), timers);
    const a = desks[0]!;
    const out = movePieces(doc, [a.id], -a.x, 0);
    live.schedule(doc);
    live.schedule(out);
    expect(timers.count()).toBe(1);
    live.dragging(out, [a.id]);
    expect(live.issues()).toHaveLength(1);
    timers.flush();
    expect(live.issues().length).toBeGreaterThan(0);
    expect(live.issues().every((i) => !/\d+,\d+/.test(i.message))).toBe(true);
    live.now(doc);
    expect(live.issues()).toEqual([]);
    expect(seen.length).toBe(3);
  });
});
