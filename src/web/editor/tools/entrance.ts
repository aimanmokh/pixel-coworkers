import { setEntrance } from '../../../core/editor/building-ops';
import { streetEdge } from '../../../core/layout-doc/world';
import type { Tool } from '../api';
import { COLOURS, fillRects, runOp, tileRect } from './common';

/**
 * The entrance tool (E): the tiles along the street side light up; click one to put the street
 * door there. Anywhere else is refused with the reason.
 */
export function createEntranceTool(): Tool {
  return {
    id: 'entrance',
    label: 'Entrance',
    shortcut: 'E',
    activate: (api) => api.redraw(),
    deactivate: (api) => api.redraw(),
    down(p, api) {
      if (p.button !== 0) return false;
      runOp(api, 'Move entrance', (d) => setEntrance(d, p.tile));
      return true;
    },
    draw(ctx, api, poly) {
      const doc = api.doc();
      fillRects(ctx, poly, streetEdge(doc).map(tileRect), COLOURS.hint, COLOURS.hintLine);
      fillRects(ctx, poly, [tileRect(doc.entrance)], 'rgba(255, 200, 40, 0.7)', 'rgba(200, 140, 0, 1)');
    },
  };
}
