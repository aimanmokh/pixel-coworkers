import type { TemplateId } from '../../core/templates';

/**
 * The welcome's live preview, gated: applying a plan re-seats every agent and costs a frame or
 * two, so a template goes live only once the pointer or focus rests on its card, never twice in a
 * row, and the saved office comes back only when something else was actually shown.
 */

export interface PreviewTarget {
  show(id: TemplateId): void;
  /** Put the saved office back. */
  restore(): void;
}

export interface PreviewGate {
  /** The card resting under the pointer or focus (null: none, the saved office). */
  want(id: TemplateId | null): void;
  /** The office was just reloaded (a pick was saved): nothing is previewed any more. */
  settle(): void;
}

export function previewGate(target: PreviewTarget, delayMs: number): PreviewGate {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let shown: TemplateId | null = null;
  const cancel = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  return {
    want(id) {
      cancel();
      if (id === shown) return;
      if (id === null) {
        shown = null;
        return target.restore();
      }
      timer = setTimeout(() => {
        timer = null;
        shown = id;
        target.show(id);
      }, delayMs);
    },
    settle() {
      cancel();
      shown = null;
    },
  };
}
