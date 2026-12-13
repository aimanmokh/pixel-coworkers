import type { LayoutDoc } from '../layout-doc/types';

/**
 * "Big open office": a 32 x 24 floor for a busy day. Sixteen desks in four banks on one open
 * floor under the planning wall, the boss and a boardroom down the right behind glass, a big
 * kitchen, and a lobby wide enough for the post, the printer and the archive desk.
 */
export const BIG_OPEN_OFFICE: LayoutDoc = {
  version: 3,
  name: 'Big open office',
  template: 'big-open-office',
  orientation: 0,
  footprint: [{ x: 0, y: 0, w: 32, h: 24 }],
  rooms: [
    { id: 'open-office', name: 'Open office', type: 'work', rects: [{ x: 0, y: 0, w: 20, h: 14 }], floor: 'iso-floor-carpet-sage' },
    { id: 'boss', name: 'Boss', type: 'boss', rects: [{ x: 21, y: 0, w: 11, h: 6 }], floor: 'iso-floor-oak' },
    { id: 'boardroom', name: 'Boardroom', type: 'meeting', rects: [{ x: 21, y: 7, w: 11, h: 7 }], floor: 'iso-floor-carpet-warm' },
    { id: 'kitchen', name: 'Kitchen', type: 'canteen', rects: [{ x: 21, y: 15, w: 11, h: 9 }], floor: 'iso-floor-terrazzo' },
    { id: 'lobby', name: 'Lobby', type: 'lobby', rects: [{ x: 0, y: 15, w: 20, h: 9 }], floor: 'iso-floor-vinyl' },
  ],
  walls: [
    { x: 20, y: 0, len: 24, axis: 'y', kind: 'wall' },
    { x: 0, y: 14, len: 20, axis: 'x', kind: 'wall' },
    { x: 21, y: 6, len: 11, axis: 'x', kind: 'glass' },
    { x: 21, y: 14, len: 11, axis: 'x', kind: 'wall' },
  ],
  doorways: [
    { x: 20, y: 2 }, { x: 20, y: 3 }, { x: 20, y: 9 }, { x: 20, y: 10 },
    { x: 9, y: 14 }, { x: 10, y: 14 }, { x: 20, y: 18 }, { x: 20, y: 19 },
  ],
  windows: [{ x: 1, y: 0, len: 3, side: 'north' }, { x: 24, y: 0, len: 4, side: 'north' }],
  entrance: { x: 10, y: 23 },
  furniture: [
    ...[1, 5, 9, 13].flatMap((x, i) => [
      { id: `d${i * 4 + 1}`, kind: 'deskBack' as const, x, y: 3 },
      { id: `d${i * 4 + 2}`, kind: 'desk' as const, x, y: 4 },
      { id: `d${i * 4 + 3}`, kind: 'deskBack' as const, x, y: 8 },
      { id: `d${i * 4 + 4}`, kind: 'desk' as const, x, y: 9 },
    ]),
    { id: 'p1', kind: 'whiteboard', x: 7, y: 0 },
    { id: 'p2', kind: 'terminal', x: 0, y: 6 },
    { id: 'p3', kind: 'cabinet', x: 17, y: 3, w: 1, h: 4 },
    { id: 'p4', kind: 'shelf', x: 16, y: 12 },
    { id: 'p5', kind: 'plant', x: 0, y: 13 },
    { id: 'p6', kind: 'bossDesk', x: 25, y: 2 },
    { id: 'p7', kind: 'credenza', x: 28, y: 0 },
    { id: 'p8', kind: 'plant', x: 31, y: 0 },
    { id: 'p9', kind: 'table', x: 23, y: 9, w: 6, h: 2, chairs: true },
    { id: 'p10', kind: 'plant', x: 31, y: 13 },
    { id: 'p11', kind: 'coffee', x: 22, y: 15 },
    { id: 'p12', kind: 'fridge', x: 27, y: 15 },
    { id: 'p13', kind: 'vending', x: 28, y: 15 },
    { id: 'p14', kind: 'canteenTable', x: 23, y: 19, w: 3, h: 1 },
    { id: 'p15', kind: 'canteenTable', x: 27, y: 19, w: 3, h: 1 },
    { id: 'p16', kind: 'mail', x: 0, y: 15 },
    { id: 'p17', kind: 'printer', x: 3, y: 15 },
    { id: 'p18', kind: 'coatrack', x: 0, y: 18 },
    { id: 'p19', kind: 'archive', x: 5, y: 17 },
    { id: 'p20', kind: 'kiosk', x: 12, y: 20, w: 3, h: 1 },
    { id: 'p21', kind: 'easel', x: 16, y: 16 },
    { id: 'p22', kind: 'plant', x: 19, y: 23 },
  ],
};
