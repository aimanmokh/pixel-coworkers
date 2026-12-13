import {
  addFootprintRect, removeFootprintRect, resizeSide, rotateBuilding, setFootprintPolygon,
} from '../../../core/editor/building-ops';
import { boundsOfTiles, tilesOf } from '../../../core/editor/polygon';
import { addRotation, type LayoutDoc, type Rotation, type Side } from '../../../core/layout-doc';
import type { Tile } from '../../../core/path';
import type { EditorApi, Tool, ToolPointer } from '../api';
import {
  COLOURS, distanceToSide, fillRects, fillStrips, moveDrag, nearestSides, preview, rectBetween, runOp, startDrag, type DocOp, type Drag, type Poly,
} from './common';

/**
 * The footprint tool (B): drag a rect to add it to the building, Alt- or right-drag to cut it away;
 * drag an outer side of the building to push or pull that whole side; Shift-click corner points and
 * press Enter for an outline; [ and ] turn the building on its site (the entrance and the planning
 * wall follow in the same undo step).
 */

/** How near an outer side (in tiles) a press must be to grab the side rather than draw. */
const SIDE_GRAB = 0.3;

type Gesture = { readonly kind: 'rect'; readonly drag: Drag } | { readonly kind: 'side'; readonly side: Side; readonly delta: number };

export interface FootprintTool extends Tool {
  /** Corner points placed so far for an outline (Shift-click). */
  corners(): readonly Tile[];
}

/** The building's turn by a quarter, as one command (for the building inspector's picker too). */
export function rotateBuildingTo(api: EditorApi, orientation: Rotation): boolean {
  return runOp(api, 'Rotate building', (d) => rotateBuilding(d, orientation));
}

export const turnBuilding = (api: EditorApi, by: Rotation): boolean => rotateBuildingTo(api, addRotation(api.doc().orientation, by));

/** The outer side of the building a press is on (a tile on the bounding box's edge, near that side). */
function grabbedSide(doc: LayoutDoc, p: ToolPointer): Side | null {
  const tiles = tilesOf(doc.footprint);
  if (!tiles.has(`${p.tile.x},${p.tile.y}`)) return null;
  const b = boundsOfTiles(tiles);
  const extreme: Record<Side, boolean> = { north: p.tile.y === b.y0, south: p.tile.y === b.y1, west: p.tile.x === b.x0, east: p.tile.x === b.x1 };
  return nearestSides(p).find((s) => extreme[s] && distanceToSide(p, s) <= SIDE_GRAB) ?? null;
}

function sideDelta(doc: LayoutDoc, side: Side, at: readonly [number, number]): number {
  const b = boundsOfTiles(tilesOf(doc.footprint));
  if (side === 'south') return Math.round(at[1] - (b.y1 + 1));
  if (side === 'north') return Math.round(b.y0 - at[1]);
  if (side === 'east') return Math.round(at[0] - (b.x1 + 1));
  return Math.round(b.x0 - at[0]);
}

function gestureOp(g: Gesture): DocOp {
  if (g.kind === 'side') return (d) => resizeSide(d, g.side, g.delta);
  const r = rectBetween(g.drag.from, g.drag.to);
  return g.drag.erase ? (d) => removeFootprintRect(d, r) : (d) => addFootprintRect(d, r);
}

export function createFootprintTool(): FootprintTool {
  let gesture: Gesture | null = null;
  let corners: Tile[] = [];
  let ghost: LayoutDoc | null = null;
  const reset = (api: EditorApi): void => {
    gesture = null;
    ghost = null;
    api.redraw();
  };
  const commitOutline = (api: EditorApi): boolean => {
    const points = corners;
    corners = [];
    api.redraw();
    return runOp(api, 'Draw building outline', (d) => setFootprintPolygon(d, points));
  };
  return {
    id: 'footprint',
    label: 'Building',
    shortcut: 'B',
    corners: () => corners,
    deactivate: (api) => {
      corners = [];
      reset(api);
    },
    down(p, api) {
      if (p.button !== 0 && p.button !== 2) return false;
      if (p.shift) {
        corners = [...corners, { x: Math.round(p.at[0]), y: Math.round(p.at[1]) }];
        api.redraw();
        return true;
      }
      const side = p.button === 0 && !p.alt ? grabbedSide(api.doc(), p) : null;
      gesture = side ? { kind: 'side', side, delta: 0 } : { kind: 'rect', drag: startDrag(p) };
      ghost = gesture.kind === 'rect' ? preview(api, gestureOp(gesture)) : null;
      api.redraw();
      return true;
    },
    move(p, api) {
      if (!gesture) return false;
      const next: Gesture = gesture.kind === 'side' ? { ...gesture, delta: sideDelta(api.doc(), gesture.side, p.at) } : { ...gesture, drag: moveDrag(gesture.drag, p)! };
      if (JSON.stringify(next) !== JSON.stringify(gesture)) {
        gesture = next;
        ghost = preview(api, gestureOp(next));
        api.redraw();
      }
      return true;
    },
    up(_p, api) {
      if (!gesture) return false;
      const g = gesture;
      reset(api);
      const label = g.kind === 'side' ? 'Resize building' : g.drag.erase ? 'Cut building' : 'Extend building';
      runOp(api, label, gestureOp(g));
      return true;
    },
    keydown(e, api) {
      if (e.key === '[' || e.key === ']') return turnBuilding(api, e.key === ']' ? 90 : 270) || true;
      if (e.key === 'Enter' && corners.length > 0) return commitOutline(api) || true;
      if (e.key === 'Escape' && (corners.length > 0 || gesture)) {
        corners = [];
        reset(api);
        return true;
      }
      return false;
    },
    draw(ctx, api, poly) {
      drawFootprint(ctx, api, poly, gesture, ghost, corners);
    },
  };
}

function drawFootprint(ctx: CanvasRenderingContext2D, api: EditorApi, poly: Poly, g: Gesture | null, ghost: LayoutDoc | null, corners: readonly Tile[]): void {
  if (g?.kind === 'rect') {
    const r = rectBetween(g.drag.from, g.drag.to);
    fillRects(ctx, poly, [r], g.drag.erase ? COLOURS.remove : COLOURS.add, g.drag.erase ? COLOURS.removeLine : COLOURS.addLine);
  }
  if (ghost) fillRects(ctx, poly, ghost.footprint, 'rgba(0,0,0,0)', COLOURS.hintLine);
  if (!g) fillRects(ctx, poly, api.doc().footprint, 'rgba(0,0,0,0)', 'rgba(40, 120, 220, 0.5)');
  fillStrips(ctx, poly, corners.map((c) => [c.x - 0.15, c.y - 0.15, 0.3, 0.3]), COLOURS.addLine);
}
