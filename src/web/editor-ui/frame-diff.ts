/**
 * What changed since the editor chrome's last frame. A forced re-render (`invalidate`, when what is
 * armed changes) redraws every panel but must not hide an edit made in the same frame: placing a
 * piece also disarms the furniture tool, and the draft still has to reach the preview and autosave.
 */

export interface FrameChange {
  /** The draft is a different document than last frame (never on the first frame seen). */
  readonly doc: boolean;
  /** Anything watched differs, or a re-render was forced. */
  readonly any: boolean;
}

export class FrameDiff<D> {
  private last: readonly unknown[] = [];
  private doc: D | undefined;

  /** Re-render every panel next frame. */
  invalidate(): void {
    this.last = [];
  }

  next(doc: D, rest: readonly unknown[]): FrameChange {
    const now = [doc, ...rest];
    const was = this.last;
    this.last = now;
    const docChanged = this.doc !== undefined && this.doc !== doc;
    this.doc = doc;
    return { doc: docChanged, any: !now.every((v, i) => v === was[i]) };
  }
}
