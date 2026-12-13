/**
 * When the layout editor's camera frames the building. It frames when the editor opens, when the
 * draft switches template, when the building is turned or resized, and on an explicit fit (0, 1 or
 * a double click). It never reframes because a panel grew or shrank (the problems list opening,
 * the inspector filling): the next click must land on the tile the user aimed at.
 *
 * The editor asks with `requestEditorFrame()`; the camera listens with `onEditorFrame()`, so the
 * two meet here instead of in main.ts.
 */

const listeners = new Set<() => void>();

export function requestEditorFrame(): void {
  for (const fn of listeners) fn();
}

export function onEditorFrame(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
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
