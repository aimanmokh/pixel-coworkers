import { afterEach, describe, expect, it } from 'vitest';
import { applyDoc, FLOOR_WALLS } from '../src/core/building';
import { defaultDoc } from '../src/core/layout-doc/default-doc';
import { docPlan } from '../src/core/layout-doc/world';
import { BLANK } from '../src/core/templates/blank';
import { setPreviewPlan, shownWalls } from '../src/web/shown-plan';

const tiles = (walls: readonly { x: number; y: number; door?: boolean }[]): string[] => walls.map((w) => `${w.x},${w.y}${w.door ? 'd' : ''}`).sort();

describe('the walls drawn follow the editor draft', () => {
  afterEach(() => {
    setPreviewPlan(null);
    applyDoc(defaultDoc());
  });

  it('are the live office walls when there is no draft', () => {
    applyDoc(defaultDoc());
    expect(tiles(shownWalls())).toEqual(tiles(FLOOR_WALLS[0]!));
  });

  it('include a wall drawn in the draft (W) before it is saved or put live', () => {
    applyDoc(BLANK);
    const draft = { ...BLANK, walls: [...BLANK.walls, { x: 3, y: 4, len: 6, axis: 'x' as const, kind: 'wall' as const }] };
    setPreviewPlan(docPlan(draft));
    expect(FLOOR_WALLS[0]).toHaveLength(0);
    expect(shownWalls().length).toBe(6);
  });

  it('cut a doorway drawn in the draft (D)', () => {
    applyDoc(BLANK);
    const walled = { ...BLANK, walls: [{ x: 3, y: 4, len: 6, axis: 'x' as const, kind: 'wall' as const }] };
    setPreviewPlan(docPlan(walled));
    const before = shownWalls().filter((w) => w.door).length;
    setPreviewPlan(docPlan({ ...walled, doorways: [{ x: 5, y: 4 }] }));
    expect(shownWalls().filter((w) => w.door).length).toBe(before + 1);
  });
});
