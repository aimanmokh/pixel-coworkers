import { addWall, eraseWall, lineTiles } from '../../../core/editor/building-walls';
import type { WallKind } from '../../../core/office';
import type { Tool } from '../api';
import { COLOURS, fillRects, moveDrag, runOp, startDrag, tileRect, type Drag } from './common';

/**
 * The wall tool (W): drag a straight line to build a wall run of the chosen kind (wall, glass or
 * frosted glass); Alt- or right-drag erases walls (and the doorways in them) along the line.
 */

export interface WallTool extends Tool {
  kind(): WallKind;
  setKind(k: WallKind): void;
}

export function createWallTool(initial: WallKind = 'wall'): WallTool {
  let kind = initial;
  let drag: Drag | null = null;
  return {
    id: 'wall',
    label: 'Wall',
    shortcut: 'W',
    kind: () => kind,
    setKind: (k) => {
      kind = k;
    },
    deactivate: (api) => {
      drag = null;
      api.redraw();
    },
    down(p, api) {
      if (p.button !== 0 && p.button !== 2) return false;
      drag = startDrag(p);
      api.redraw();
      return true;
    },
    move(p, api) {
      if (!drag) return false;
      const next = moveDrag(drag, p);
      if (next !== drag) {
        drag = next;
        api.redraw();
      }
      return true;
    },
    up(_p, api) {
      if (!drag) return false;
      const d = drag;
      drag = null;
      api.redraw();
      if (d.erase) runOp(api, 'Erase wall', (doc) => eraseWall(doc, d.from, d.to));
      else runOp(api, kind === 'wall' ? 'Build wall' : 'Build glass wall', (doc) => addWall(doc, d.from, d.to, kind));
      return true;
    },
    draw(ctx, _api, poly) {
      if (!drag) return;
      const tiles = lineTiles(drag.from, drag.to).tiles.map(tileRect);
      fillRects(ctx, poly, tiles, drag.erase ? COLOURS.remove : COLOURS.add, drag.erase ? COLOURS.removeLine : COLOURS.addLine);
    },
  };
}
