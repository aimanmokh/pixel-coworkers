import { piecesUnderNewWalls } from '../../../core/editor/building-doors';
import { snapWallLine } from '../../../core/editor/building-snap';
import { addWall, eraseWall, lineTiles } from '../../../core/editor/building-walls';
import type { LayoutDoc } from '../../../core/layout-doc/types';
import type { Tile } from '../../../core/path';
import type { WallKind } from '../../../core/office';
import type { EditorApi, Tool } from '../api';
import { COLOURS, fillRects, moveDrag, preview, runOp, startDrag, tileRect, type Drag } from './common';

/**
 * The wall tool (W): drag a straight line to build a wall run of the chosen kind (wall, glass or
 * frosted glass); Alt- or right-drag erases walls (and the doorways in them) along the line. Pieces
 * the new wall would run through show in red while dragging.
 */

export interface WallTool extends Tool {
  kind(): WallKind;
  setKind(k: WallKind): void;
}

/** The line a new wall takes: snapped to meet walls when the editor's wall snap is on. */
function wallLine(api: EditorApi, doc: LayoutDoc, d: Drag): [Tile, Tile] {
  return api.snap.walls && !d.erase ? snapWallLine(doc, d.from, d.to) : [d.from, d.to];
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
      else {
        const [a, b] = wallLine(api, api.doc(), d);
        runOp(api, kind === 'wall' ? 'Build wall' : 'Build glass wall', (doc) => addWall(doc, a, b, kind));
      }
      return true;
    },
    draw(ctx, api, poly) {
      if (!drag) return;
      const line = wallLine(api, api.doc(), drag);
      const tiles = lineTiles(...line).tiles.map(tileRect);
      fillRects(ctx, poly, tiles, drag.erase ? COLOURS.remove : COLOURS.add, drag.erase ? COLOURS.removeLine : COLOURS.addLine);
      const after = drag.erase ? null : preview(api, (doc) => addWall(doc, line[0], line[1], kind));
      if (after) fillRects(ctx, poly, piecesUnderNewWalls(api.doc(), after), COLOURS.remove, COLOURS.removeLine);
    },
  };
}
