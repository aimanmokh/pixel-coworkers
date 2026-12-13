/**
 * The editing keys (docs/EDITOR.md, "Keyboard") as plain data: which action a key press means.
 * Tool keys (V, B, R...) and T, Ctrl+S, ? belong to the toolbar (builder 4); these are the ones
 * that act on the draft and the selection.
 */

export type EditAction =
  | { readonly kind: 'undo' | 'redo' | 'copy' | 'cut' | 'paste' | 'duplicate' | 'remove' | 'selectAll' | 'escape' }
  | { readonly kind: 'rotate'; readonly by: 90 | 270 }
  | { readonly kind: 'nudge'; readonly dx: number; readonly dy: number };

export interface KeyPress {
  readonly key: string;
  readonly shiftKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
}

const MOD_KEYS: Readonly<Record<string, EditAction['kind']>> = { c: 'copy', x: 'cut', v: 'paste', d: 'duplicate', a: 'selectAll', y: 'redo' };
const ARROWS: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
export const NUDGE_BIG = 5;

function withMod(e: KeyPress): EditAction | null {
  const k = e.key.toLowerCase();
  if (k === 'z') return { kind: e.shiftKey ? 'redo' : 'undo' };
  const kind = MOD_KEYS[k];
  return kind ? ({ kind } as EditAction) : null;
}

export function editAction(e: KeyPress): EditAction | null {
  if (e.altKey) return null;
  if (e.ctrlKey || e.metaKey) return withMod(e);
  const arrow = ARROWS[e.key];
  if (arrow) {
    const step = e.shiftKey ? NUDGE_BIG : 1;
    return { kind: 'nudge', dx: arrow[0] * step, dy: arrow[1] * step };
  }
  if (e.key === 'Delete' || e.key === 'Backspace') return { kind: 'remove' };
  if (e.key === 'Escape') return { kind: 'escape' };
  if (e.key === 'q' || e.key === 'Q') return { kind: 'rotate', by: 270 };
  if (e.key === '.') return { kind: 'rotate', by: 90 };
  return null;
}
