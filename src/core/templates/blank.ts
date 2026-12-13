import type { LayoutDoc } from '../layout-doc/types';

/**
 * "Blank": new from scratch (docs/EDITOR.md). A 20 x 16 rectangle with a lobby at the front and
 * the street door in it, nothing else. It starts with issues on purpose: the list of what the
 * office still needs (desks, the planning wall, the stations) is the first-run checklist.
 */
export const BLANK: LayoutDoc = {
  version: 3,
  name: 'New office',
  template: 'blank',
  orientation: 0,
  footprint: [{ x: 0, y: 0, w: 20, h: 16 }],
  rooms: [{ id: 'lobby', name: 'Lobby', type: 'lobby', rects: [{ x: 0, y: 11, w: 20, h: 5 }], floor: 'iso-floor-terrazzo' }],
  walls: [],
  doorways: [],
  windows: [],
  entrance: { x: 10, y: 15 },
  furniture: [],
};
