import { describe, expect, it } from 'vitest';
import { MAIN } from '../src/core/floors/main';
import { artColumns, artHidden } from '../src/web/wall-art';

describe('wall art spots', () => {
  it('picks free columns left to right, at least the gap apart', () => {
    expect(artColumns(0, 20, () => true, 4)).toEqual([0, 4, 8, 12, 16]);
    expect(artColumns(0, 20, (x) => x >= 6, 4)).toEqual([6, 10, 14, 18]);
    expect(artColumns(0, 10, (x) => x === 2 || x === 3 || x === 9, 4)).toEqual([2, 9]);
  });

  it('counts a column hidden when anything stands against the back wall there, or something tall just in front', () => {
    const hidden = (x: number): boolean => artHidden(MAIN.furniture, x, 2);
    for (const x of [18, 19, 20, 21]) expect(hidden(x)).toBe(true); // the library bookshelf
    expect(hidden(23)).toBe(true); // the plant
    expect(hidden(22)).toBe(false); // between the shelf and the plant
    expect(hidden(29)).toBe(false); // the archive's free corner
    expect(hidden(26)).toBe(true); // the filing row
  });

  it('a rug or a low counter never hides wall art', () => {
    expect(artHidden([{ kind: 'rug', rect: { x: 5, y: 2, w: 3, h: 2 } }], 6, 2)).toBe(false);
    expect(artHidden([{ kind: 'coffee', rect: { x: 5, y: 2, w: 4, h: 1 } }], 6, 2)).toBe(false);
  });
});
