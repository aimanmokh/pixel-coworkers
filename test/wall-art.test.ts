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
    const rows = MAIN.furniture.filter((f) => f.kind === 'archiveRow');
    for (const r of rows) expect(hidden(r.rect.x), `filing row at ${r.rect.x}`).toBe(true);
    const between = rows[0]!.rect.x + 1;
    expect(hidden(between)).toBe(false); // the aisle between the filing rows
    const credenza = MAIN.furniture.find((f) => f.kind === 'credenza' && f.rect.y === 2)!;
    expect(hidden(credenza.rect.x)).toBe(false); // a low credenza under the boss's window
  });

  it('on the left wall, counts a row hidden by what stands against it, or something tall one column in', () => {
    const bookcase = MAIN.furniture.find((f) => f.kind === 'bookcase' && f.rect.x === 1)!;
    expect(artHidden(MAIN.furniture, bookcase.rect.y, 1, 'left')).toBe(true);
    expect(artHidden([{ kind: 'cabinet', rect: { x: 2, y: 5, w: 1, h: 4 } }], 6, 1, 'left')).toBe(true);
    expect(artHidden([{ kind: 'desk', rect: { x: 2, y: 5, w: 3, h: 1 } }], 5, 1, 'left')).toBe(false);
  });

  it('a rug or a low counter never hides wall art', () => {
    expect(artHidden([{ kind: 'rug', rect: { x: 5, y: 2, w: 3, h: 2 } }], 6, 2)).toBe(false);
    expect(artHidden([{ kind: 'coffee', rect: { x: 5, y: 2, w: 4, h: 1 } }], 6, 2)).toBe(false);
  });
});
