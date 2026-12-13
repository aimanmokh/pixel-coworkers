/**
 * When the layout editor's camera frames the building. It frames when the editor opens, when the
 * draft switches template, when the building is turned or resized, and on an explicit fit (0, 1 or
 * a double click). It never reframes because a panel grew or shrank (the problems list opening,
 * the inspector filling): the next click must land on the tile the user aimed at.
 *
 * The editor asks with `requestEditorFrame()`; the camera listens with `onEditorFrame()`, so the
 * two meet here instead of in main.ts.
 */

import type { Rect } from './camera';
import type { LayoutProjection } from './layout-projection';

const listeners = new Set<() => void>();
/** The draft's plan on the canvas while it has a new shape (drawn as a plan over the saved office), else null. */
let subject: Rect | null = null;

export function requestEditorFrame(): void {
  for (const fn of listeners) fn();
}

export function onEditorFrame(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** What the editor shows besides the saved building: the reshaped draft's plan (editor-page.ts). */
export function setEditorSubject(r: Rect | null): void {
  subject = r;
}

export function editorSubject(): Rect | null {
  return subject;
}

/** The saved building and the draft's plan together: what the editor frames. */
export function framedSubject(building: Rect, plan: Rect | null): Rect {
  if (!plan) return building;
  const x = Math.min(building.x, plan.x);
  const y = Math.min(building.y, plan.y);
  return { x, y, w: Math.max(building.x + building.w, plan.x + plan.w) - x, h: Math.max(building.y + building.h, plan.y + plan.h) - y };
}

/** The canvas box round a plan's outline rects. */
export function planBounds(proj: Pick<LayoutProjection, 'tilePolygon'>, outline: readonly Rect[]): Rect | null {
  const pts = outline.flatMap((r) => proj.tilePolygon(r.x, r.y, r.w, r.h));
  if (pts.length === 0) return null;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Seconds after a request during which the target still follows the panels as they appear. */
export const FRAME_SETTLE_S = 0.3;

/**
 * The framing target, measured while a request settles and then held. Opening the editor shows
 * its panels over a frame or two, so the target follows them that long; after that a panel that
 * changes size leaves the camera where it is until the next request.
 */
export class FrameHold<T> {
  private left = 0;
  private held: T | null = null;

  request(): void {
    this.left = FRAME_SETTLE_S;
    this.held = null;
  }

  target(dt: number, measure: () => T): T {
    if (this.held === null || this.left > 0) {
      this.held = measure();
      this.left = Math.max(0, this.left - dt);
    }
    return this.held;
  }
}
