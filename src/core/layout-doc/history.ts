/**
 * Undo and redo for the editor (docs/EDITOR.md, "Commands and undo"). Every edit is a Command: a
 * pure function from one document to the next, which also knows how to make its own inverse from
 * the document it was applied to. History is immutable like the documents: every call returns a
 * new one. The laws every command must keep (test/layout-doc-history.test.ts checks the helpers):
 *
 *   invert(before).apply(apply(before)) deep-equals before
 *   apply never mutates its argument
 */

export interface Command<D> {
  /** Shown in the Undo/Redo tooltips: "Move desk", "Rotate building". */
  readonly label: string;
  apply(doc: D): D;
  /** The command that undoes this one, given the document it was applied to. */
  invert(before: D): Command<D>;
  /**
   * Commands with the same non-empty key, executed back to back, merge into one undo step
   * (a drag is many moves; one Ctrl+Z puts the piece back where the drag began).
   */
  readonly mergeKey?: string;
}

export interface History<D> {
  readonly doc: D;
  readonly undo: readonly Command<D>[];
  readonly redo: readonly Command<D>[];
  /** Key of the last executed command, while it may still merge. */
  readonly lastKey: string | null;
}

export const MAX_UNDO = 200;

export function newHistory<D>(doc: D): History<D> {
  return { doc, undo: [], redo: [], lastKey: null };
}

/** Run a command: the new document, its inverse on the undo stack, redo cleared. */
export function execute<D>(h: History<D>, cmd: Command<D>): History<D> {
  const doc = cmd.apply(h.doc);
  if (doc === h.doc) return h;
  const merging = cmd.mergeKey !== undefined && cmd.mergeKey === h.lastKey && h.undo.length > 0;
  const undo = merging ? h.undo : [...h.undo, cmd.invert(h.doc)].slice(-MAX_UNDO);
  return { doc, undo, redo: [], lastKey: cmd.mergeKey ?? null };
}

export function undo<D>(h: History<D>): History<D> {
  const cmd = h.undo.at(-1);
  if (!cmd) return h;
  return { doc: cmd.apply(h.doc), undo: h.undo.slice(0, -1), redo: [...h.redo, cmd.invert(h.doc)], lastKey: null };
}

export function redo<D>(h: History<D>): History<D> {
  const cmd = h.redo.at(-1);
  if (!cmd) return h;
  return { doc: cmd.apply(h.doc), undo: [...h.undo, cmd.invert(h.doc)].slice(-MAX_UNDO), redo: h.redo.slice(0, -1), lastKey: null };
}

export const canUndo = <D>(h: History<D>): boolean => h.undo.length > 0;
export const canRedo = <D>(h: History<D>): boolean => h.redo.length > 0;
/** Stop merging: the next command starts a new undo step (pointer up at the end of a drag). */
export const seal = <D>(h: History<D>): History<D> => (h.lastKey === null ? h : { ...h, lastKey: null });

/**
 * The always-correct command: from a pure edit function. Its inverse puts back the whole document
 * it was applied to. Documents are small (tens of KB) and shared structurally, so this is cheap.
 */
export function editCommand<D>(label: string, edit: (doc: D) => D, mergeKey?: string): Command<D> {
  return {
    label,
    apply: edit,
    invert: (before) => editCommand(label, () => before),
    ...(mergeKey !== undefined ? { mergeKey } : {}),
  };
}

/** Several commands as one undo step, applied in order and undone in reverse. */
export function batch<D>(label: string, cmds: readonly Command<D>[]): Command<D> {
  return {
    label,
    apply: (doc) => cmds.reduce((d, c) => c.apply(d), doc),
    invert: (before) => {
      const states = cmds.reduce<D[]>((acc, c) => [...acc, c.apply(acc.at(-1)!)], [before]);
      return batch(label, cmds.map((c, i) => c.invert(states[i]!)).reverse());
    },
  };
}
