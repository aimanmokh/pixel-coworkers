import { describe, expect, it } from 'vitest';
import { snowCapCells } from '../src/web/snow-cap';
import { capDepth } from '../src/web/sprite-fx';

const at = (cells: ReturnType<typeof snowCapCells>, x: number, y: number) => cells.find((c) => c.x === x && c.y === y);

describe('snow cap placement', () => {
  it('settles on every upward-facing pixel, not only the top of each column', () => {
    // A branch under a higher branch: both carry snow.
    const rows = ['..a....', '..a....', 'bbbbb..', '.......', '..ccccc'];
    const cells = snowCapCells(rows, 1);
    expect(at(cells, 2, 0)).toBeDefined();
    expect(at(cells, 0, 2)).toBeDefined();
    expect(at(cells, 4, 2)).toBeDefined();
    expect(at(cells, 2, 4)).toBeDefined();
    expect(at(cells, 2, 1)).toBeUndefined();
  });

  it('lies deeper on broad tops, with a cool shade row under it', () => {
    const rows = ['.....', 'aaaaa', 'aaaaa', 'aaaaa', 'aaaaa'];
    const cells = snowCapCells(rows, 2);
    expect(at(cells, 2, 1)?.shade).toBe(false);
    expect(at(cells, 2, 2)?.shade).toBe(false);
    expect(at(cells, 2, 3)?.shade).toBe(true);
    expect(at(cells, 2, 4)).toBeUndefined();
  });

  it('keeps a thin twig a twig: one snow pixel, no shade eating it', () => {
    const rows = ['.a.', '.a.', '.a.'];
    expect(snowCapCells(rows, 3)).toEqual([{ x: 1, y: 0, shade: false }]);
  });

  it('never snows on glow-key pixels or empty space', () => {
    expect(snowCapCells(['***', '...'], 2)).toEqual([]);
  });

  it('blankets a jagged top (a hedge) from each column top down, with the shade row under it', () => {
    const rows = ['.a.a.', 'aaaaa', 'aaaaa', 'aaaaa', 'aaaaa'];
    const cells = snowCapCells(rows, 1, 2);
    for (const x of [0, 2, 4]) {
      expect(at(cells, x, 1)?.shade).toBe(false);
      expect(at(cells, x, 2)?.shade).toBe(false);
      expect(at(cells, x, 3)?.shade).toBe(true);
    }
    expect(at(cells, 1, 0)?.shade).toBe(false);
    expect(at(cells, 1, 1)?.shade).toBe(false);
    expect(at(cells, 1, 2)?.shade).toBe(true);
  });
});

describe('snow on the garden (SITE-03)', () => {
  it('settles deep on hedges, bushes, beds and benches, not only a 2 px rim', () => {
    expect(capDepth('iso-hedge-box')).toEqual([1, 5]);
    expect(capDepth('iso-hedge-flower')).toEqual([1, 5]);
    expect(capDepth('iso-bush-flower')).toEqual([2, 3]);
    expect(capDepth('iso-planter-long')).toEqual([2, 4]);
    expect(capDepth('iso-bench')).toEqual([1, 2]);
    expect(capDepth('iso-bus')).toEqual([2, 0]);
  });
});
