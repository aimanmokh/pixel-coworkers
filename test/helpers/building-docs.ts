import type { LayoutDoc, RoomDoc } from '../../src/core/layout-doc';
import type { Rect } from '../../src/core/office';

/** Small hand-made documents for the building tools' tests (builder 2). */

export const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

export const room = (id: string, rects: readonly Rect[], more: Partial<RoomDoc> = {}): RoomDoc => ({
  id, name: id[0]!.toUpperCase() + id.slice(1), type: 'work', rects, floor: 'iso-floor-oak', ...more,
});

/** A 10 x 8 box at (1, 2): a lobby across the front, a work room behind, a wall between with a door. */
export function boxDoc(): LayoutDoc {
  return {
    version: 3,
    name: 'Box',
    orientation: 0,
    footprint: [rect(1, 2, 10, 8)],
    rooms: [room('work', [rect(1, 2, 10, 4)]), room('lobby', [rect(1, 7, 10, 3)], { type: 'lobby', floor: 'iso-floor-terrazzo' })],
    walls: [{ x: 1, y: 6, len: 10, axis: 'x', kind: 'wall' }],
    doorways: [{ x: 5, y: 6 }, { x: 6, y: 6 }],
    windows: [{ x: 2, y: 2, len: 3, side: 'north' }],
    entrance: { x: 5, y: 9 },
    furniture: [],
  };
}
