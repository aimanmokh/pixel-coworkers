/**
 * Who a key press belongs to while the editor is open. The editor listens on the window in the
 * capture phase, so without this it would take keys from its own widgets: an arrow in the problems
 * list would nudge the selection instead of moving to the next problem. A widget is one of the
 * chrome's lists, rows or menus that move focus with the arrows.
 */

export type KeyOwner =
  /** Let the key through untouched (the field or widget handles it). */
  | 'pass'
  /** Stop the browser's default (Ctrl+S's "Save page as") and do nothing else. */
  | 'block'
  /** Save, committing a rename in progress first. */
  | 'save'
  /** Leave the text field and give focus back to the tool rail. */
  | 'release'
  /** The editor's own map and tools. */
  | 'editor';

export interface KeyContext {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey?: boolean;
  /** A dialog or the tour is open over the editor, or Try it is on. */
  readonly modal: boolean;
  /** Focus is in a text field. */
  readonly typing: boolean;
  /** Focus is in the furniture search (Esc gives focus back to the rail). */
  readonly search: boolean;
  /** Focus is in a popover menu or picker. */
  readonly popover: boolean;
  /** Focus is in a chrome widget that moves focus with the arrows (problems, tabs, cards, rail). */
  readonly widget: boolean;
}

/** Keys a focus-moving widget uses itself. */
const WIDGET_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter', ' ']);

export function isSaveChord(c: Pick<KeyContext, 'key' | 'ctrlKey' | 'metaKey'>): boolean {
  return (c.ctrlKey || c.metaKey) && c.key.toLowerCase() === 's';
}

export function keyOwner(c: KeyContext): KeyOwner {
  const save = isSaveChord(c);
  if (c.modal) return save ? 'block' : 'pass';
  if (save) return 'save';
  if (c.typing) return c.search && c.key === 'Escape' ? 'release' : 'pass';
  if (c.popover) return 'pass';
  if (c.widget && WIDGET_KEYS.has(c.key) && !c.ctrlKey && !c.metaKey) return 'pass';
  return 'editor';
}
