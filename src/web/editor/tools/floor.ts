import { roomAt } from '../../../core/editor/building-ops';
import { paintArea, paintRoom } from '../../../core/editor/building-rooms';
import type { Tool } from '../api';
import { COLOURS, fillRects, moveDrag, rectBetween, runOp, sameTile, startDrag, type Drag } from './common';

/**
 * The floor tool (F): click a room to lay the chosen finish in all of it; drag a rectangle to lay it
 * in just that area (rooms wholly inside are repainted; part of a room becomes its own patch).
 */

export interface FloorTool extends Tool {
  finish(): string;
  setFinish(f: string): void;
}

export function createFloorTool(initial = 'iso-floor-oak'): FloorTool {
  let finish = initial;
  let drag: Drag | null = null;
  return {
    id: 'floor',
    label: 'Floor',
    shortcut: 'F',
    finish: () => finish,
    setFinish: (f) => {
      finish = f;
    },
    deactivate: (api) => {
      drag = null;
      api.redraw();
    },
    down(p, api) {
      if (p.button !== 0) return false;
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
      if (!sameTile(d.from, d.to)) return runOp(api, 'Paint floor', (doc) => paintArea(doc, rectBetween(d.from, d.to), finish)) || true;
      const room = roomAt(api.doc(), d.from);
      if (!room) api.say('There is no room there to paint.');
      else runOp(api, `Paint ${room.name}`, (doc) => paintRoom(doc, room.id, finish));
      return true;
    },
    draw(ctx, _api, poly) {
      if (drag) fillRects(ctx, poly, [rectBetween(drag.from, drag.to)], COLOURS.add, COLOURS.addLine);
    },
  };
}
