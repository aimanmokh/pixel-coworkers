import { done, refuse, windowAxis, type OpResult } from '../../../core/editor/building-ops';
import { addWindow, removeWindow } from '../../../core/editor/building-walls';
import { isOuterEdge, tilesOf } from '../../../core/editor/polygon';
import type { LayoutDoc, Side } from '../../../core/layout-doc/types';
import type { Tile } from '../../../core/path';
import type { EditorApi, Tool, ToolPointer } from '../api';
import { COLOURS, edgeStrip, erasing, fillStrips, nearestSides, runOp } from './common';

/**
 * The window tool (N): press near an outside wall of a tile and drag along it to glaze that run;
 * Alt- or right-click a pane to take it out. Windows only go on the building's outer edges (the
 * ones on walls the camera looks through are allowed, with a warning that they will not show).
 */

interface Run {
  /** Where the press was; the run stretches from here to the pointer. */
  readonly anchor: Tile;
  readonly start: Tile;
  readonly side: Side;
  readonly len: number;
  readonly erase: boolean;
}

/** The outer side of the pressed tile nearest the pointer, if it has one. */
function outerSideAt(doc: LayoutDoc, p: ToolPointer): Side | null {
  const inside = tilesOf(doc.footprint);
  return nearestSides(p).find((side) => isOuterEdge(inside, { tile: p.tile, side })) ?? null;
}

/** The run from its start to the pointer, along the side's axis (dragging back moves the start). */
function stretch(run: Run, p: ToolPointer): Run {
  const axis = windowAxis(run.side);
  const a = axis === 'x' ? run.anchor.x : run.anchor.y;
  const b = axis === 'x' ? p.tile.x : p.tile.y;
  const lo = Math.min(a, b);
  const start = axis === 'x' ? { x: lo, y: run.anchor.y } : { x: run.anchor.x, y: lo };
  return { ...run, start, len: Math.abs(b - a) + 1 };
}

function runTiles(run: Run): Tile[] {
  const axis = windowAxis(run.side);
  return Array.from({ length: run.len }, (_, i) => (axis === 'x' ? { x: run.start.x + i, y: run.start.y } : { x: run.start.x, y: run.start.y + i }));
}

/** Take the panes out along a run (refused when there are none). */
function removeRun(doc: LayoutDoc, run: Run): OpResult {
  const next = runTiles(run).reduce((d, t) => {
    const r = removeWindow(d, t, run.side);
    return r.ok ? r.doc : d;
  }, doc);
  return next === doc ? refuse('There is no window there.') : done(next);
}

function finish(run: Run, api: EditorApi): void {
  if (run.erase) runOp(api, 'Remove window', (d) => removeRun(d, run));
  else runOp(api, 'Add window', (d) => addWindow(d, run.start, run.side, run.len));
}

export function createWindowTool(): Tool {
  let run: Run | null = null;
  return {
    id: 'window',
    label: 'Window',
    shortcut: 'N',
    deactivate: (api) => {
      run = null;
      api.redraw();
    },
    down(p, api) {
      if (p.button !== 0 && p.button !== 2) return false;
      const side = outerSideAt(api.doc(), p);
      if (!side) {
        api.say('Windows go in the outside walls: press near one.');
        return true;
      }
      run = { anchor: p.tile, start: p.tile, side, len: 1, erase: erasing(p) };
      api.redraw();
      return true;
    },
    move(p, api) {
      if (!run) return false;
      run = stretch(run, p);
      api.redraw();
      return true;
    },
    up(_p, api) {
      if (!run) return false;
      const r = run;
      run = null;
      finish(r, api);
      api.redraw();
      return true;
    },
    draw(ctx, api, poly) {
      fillStrips(ctx, poly, api.doc().windows.flatMap((w) => windowStrips(w.x, w.y, w.side, w.len)), 'rgba(120, 190, 255, 0.85)');
      if (run) fillStrips(ctx, poly, windowStrips(run.start.x, run.start.y, run.side, run.len), run.erase ? COLOURS.removeLine : COLOURS.addLine);
    },
  };
}

function windowStrips(x: number, y: number, side: Side, len: number): [number, number, number, number][] {
  const axis = windowAxis(side);
  return Array.from({ length: len }, (_, i) => edgeStrip(axis === 'x' ? { x: x + i, y } : { x, y: y + i }, side));
}
