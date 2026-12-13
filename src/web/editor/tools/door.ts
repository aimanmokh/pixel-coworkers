import { addDoor, removeDoor, wallSet } from '../../../core/editor/building-walls';
import type { Tile } from '../../../core/path';
import type { Tool } from '../api';
import { COLOURS, fillRects, runOp, tileRect } from './common';

/**
 * The door tool (D): click a wall to cut a door into it (two tiles by default, leaning toward the
 * side of the tile the pointer is on; one tile with Shift or the width option); click a door, or
 * Alt-click, to close it up again. Doors only ever go in real walls.
 */

export interface DoorTool extends Tool {
  width(): 1 | 2;
  setWidth(w: 1 | 2): void;
}

export function createDoorTool(initial: 1 | 2 = 2): DoorTool {
  let width = initial;
  let hover: Tile | null = null;
  return {
    id: 'door',
    label: 'Door',
    shortcut: 'D',
    width: () => width,
    setWidth: (w) => {
      width = w;
    },
    deactivate: (api) => {
      hover = null;
      api.redraw();
    },
    down(p, api) {
      if (p.button !== 0) return false;
      const isDoor = api.doc().doorways.some((d) => d.x === p.tile.x && d.y === p.tile.y);
      if (isDoor || p.alt) runOp(api, 'Remove door', (d) => removeDoor(d, p.tile));
      else runOp(api, 'Add door', (d) => addDoor(d, p.tile, p.shift ? 1 : width, { x: p.at[0], y: p.at[1] }));
      return true;
    },
    move(p, api) {
      if (hover?.x !== p.tile.x || hover?.y !== p.tile.y) {
        hover = p.tile;
        api.redraw();
      }
      return false;
    },
    draw(ctx, api, poly) {
      if (!hover) return;
      const onWall = wallSet(api.doc()).has(`${hover.x},${hover.y}`);
      fillRects(ctx, poly, [tileRect(hover)], onWall ? COLOURS.hint : COLOURS.remove, onWall ? COLOURS.hintLine : COLOURS.removeLine);
    },
  };
}
