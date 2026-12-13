import type { LayoutDoc } from '../layout-doc/types';

/**
 * "Small studio": a compact 19 x 14 office for one to four agents. One open studio with the
 * planning wall on its back wall, a boss's corner office, a kitchen, and a lobby with the post
 * and the printer by the door. Every station the agents need, nothing more.
 */
export const SMALL_STUDIO: LayoutDoc = {
  version: 3,
  name: 'Small studio',
  template: 'small-studio',
  orientation: 0,
  footprint: [{ x: 0, y: 0, w: 19, h: 14 }],
  rooms: [
    { id: 'studio', name: 'Studio', type: 'work', rects: [{ x: 0, y: 0, w: 12, h: 9 }], floor: 'iso-floor-carpet-sage' },
    { id: 'boss', name: 'Boss', type: 'boss', rects: [{ x: 13, y: 0, w: 6, h: 6 }], floor: 'iso-floor-oak' },
    { id: 'kitchen', name: 'Kitchen', type: 'canteen', rects: [{ x: 13, y: 7, w: 6, h: 7 }], floor: 'iso-floor-terrazzo' },
    { id: 'lobby', name: 'Lobby', type: 'lobby', rects: [{ x: 0, y: 10, w: 12, h: 4 }], floor: 'iso-floor-vinyl' },
  ],
  walls: [
    { x: 12, y: 0, len: 14, axis: 'y', kind: 'wall' },
    { x: 0, y: 9, len: 12, axis: 'x', kind: 'wall' },
    { x: 13, y: 6, len: 6, axis: 'x', kind: 'glass' },
  ],
  doorways: [{ x: 12, y: 2 }, { x: 12, y: 3 }, { x: 4, y: 9 }, { x: 5, y: 9 }, { x: 12, y: 11 }, { x: 12, y: 12 }],
  windows: [{ x: 14, y: 0, len: 3, side: 'north' }],
  entrance: { x: 5, y: 13 },
  furniture: [
    { id: 'p1', kind: 'deskBack', x: 1, y: 3 },
    { id: 'p2', kind: 'deskBack', x: 5, y: 3 },
    { id: 'p3', kind: 'desk', x: 1, y: 4 },
    { id: 'p4', kind: 'desk', x: 5, y: 4 },
    { id: 'p5', kind: 'whiteboard', x: 2, y: 0 },
    { id: 'p6', kind: 'terminal', x: 0, y: 6 },
    { id: 'p7', kind: 'cabinet', x: 9, y: 3, w: 1, h: 4 },
    { id: 'p8', kind: 'shelf', x: 5, y: 7 },
    { id: 'p9', kind: 'easel', x: 2, y: 7 },
    { id: 'p10', kind: 'bossDesk', x: 14, y: 2 },
    { id: 'p11', kind: 'coffee', x: 14, y: 7 },
    { id: 'p12', kind: 'canteenTable', x: 15, y: 11 },
    { id: 'p13', kind: 'fridge', x: 18, y: 7 },
    { id: 'p14', kind: 'mail', x: 0, y: 10 },
    { id: 'p15', kind: 'printer', x: 2, y: 10 },
    { id: 'p16', kind: 'coatrack', x: 0, y: 12 },
    { id: 'p17', kind: 'archive', x: 6, y: 11 },
    { id: 'p18', kind: 'kiosk', x: 9, y: 10 },
  ],
};
