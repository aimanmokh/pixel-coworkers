import type { ToolId } from '../editor/api';
import type { Rotation } from '../../core/layout-doc/types';

/**
 * The editor's keyboard map (docs/EDITOR.md, "Keyboard"; builder 4 owns it). One pure function
 * from a key press to an action, and the sheet the ? key shows, built from the same table so they
 * cannot drift apart. R rotates the selection (the client's choice), so the room tool is M.
 */

export type EditorTool = Exclude<ToolId, 'pan'>;

export type EditorAction =
  | { readonly id: 'tool'; readonly tool: EditorTool }
  | { readonly id: 'rotate'; readonly by: Rotation }
  | { readonly id: 'nudge'; readonly dx: number; readonly dy: number }
  | { readonly id: 'undo' | 'redo' | 'duplicate' | 'copy' | 'paste' | 'selectAll' | 'save' | 'delete' | 'escape' | 'help' | 'test' | 'building' };

export interface KeyLike {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
}

/** The single key each tool answers to, as shown on its button. */
export const TOOL_KEYS: Readonly<Record<EditorTool, string>> = {
  select: 'V', footprint: 'B', room: 'M', wall: 'W', door: 'D', window: 'N', floor: 'F', furniture: 'P', entrance: 'E',
};

const BY_LETTER = new Map(Object.entries(TOOL_KEYS).map(([tool, k]) => [k.toLowerCase(), tool as EditorTool]));

const CHORDS: Readonly<Record<string, EditorAction>> = {
  z: { id: 'undo' }, y: { id: 'redo' }, d: { id: 'duplicate' }, c: { id: 'copy' }, v: { id: 'paste' }, a: { id: 'selectAll' }, s: { id: 'save' },
};

const ARROWS: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const PLAIN: Readonly<Record<string, EditorAction>> = {
  Delete: { id: 'delete' }, Backspace: { id: 'delete' }, Escape: { id: 'escape' }, '?': { id: 'help' },
  t: { id: 'test' }, o: { id: 'building' }, q: { id: 'rotate', by: 270 }, '.': { id: 'rotate', by: 90 },
};

function chord(e: KeyLike): EditorAction | null {
  const k = e.key.toLowerCase();
  if (k === 'z' && e.shiftKey) return { id: 'redo' };
  return CHORDS[k] ?? null;
}

export function actionFor(e: KeyLike): EditorAction | null {
  if (e.altKey) return null;
  if (e.ctrlKey || e.metaKey) return chord(e);
  const arrow = ARROWS[e.key];
  if (arrow) return { id: 'nudge', dx: arrow[0] * (e.shiftKey ? 5 : 1), dy: arrow[1] * (e.shiftKey ? 5 : 1) };
  if (e.key === 'r' || e.key === 'R') return { id: 'rotate', by: e.shiftKey ? 270 : 90 };
  if (e.shiftKey) return e.key === '?' ? PLAIN['?']! : null;
  return PLAIN[e.key] ?? (BY_LETTER.has(e.key) ? { id: 'tool', tool: BY_LETTER.get(e.key)! } : null);
}

export interface SheetRow {
  readonly keys: readonly string[];
  readonly label: string;
}
export interface SheetGroup {
  readonly title: string;
  readonly rows: readonly SheetRow[];
}

const TOOL_NAMES: Readonly<Record<EditorTool, string>> = {
  select: 'Select and move', footprint: 'Building outline', room: 'Rooms', wall: 'Walls', door: 'Doorways',
  window: 'Windows', floor: 'Floor paint', furniture: 'Place furniture', entrance: 'Street entrance',
};

export const SHEET: readonly SheetGroup[] = [
  { title: 'Tools', rows: (Object.keys(TOOL_KEYS) as EditorTool[]).map((t) => ({ keys: [TOOL_KEYS[t]], label: TOOL_NAMES[t] })) },
  {
    title: 'Selection',
    rows: [
      { keys: ['R'], label: 'Rotate clockwise' },
      { keys: ['Shift', 'R'], label: 'Rotate the other way' },
      { keys: ['.'], label: 'Rotate clockwise' },
      { keys: ['Q'], label: 'Rotate the other way' },
      { keys: ['← ↑ → ↓'], label: 'Nudge one tile (Shift: five)' },
      { keys: ['Del'], label: 'Delete' },
      { keys: ['Ctrl', 'D'], label: 'Duplicate' },
      { keys: ['Ctrl', 'C'], label: 'Copy' },
      { keys: ['Ctrl', 'X'], label: 'Cut' },
      { keys: ['Ctrl', 'V'], label: 'Paste' },
      { keys: ['Ctrl', 'A'], label: 'Select all' },
      { keys: ['Esc'], label: 'Cancel, then deselect, then close (press twice)' },
    ],
  },
  {
    title: 'Office',
    rows: [
      { keys: ['Ctrl', 'Z'], label: 'Undo' },
      { keys: ['Ctrl', 'Y'], label: 'Redo (also Ctrl+Shift+Z)' },
      { keys: ['Ctrl', 'S'], label: 'Save' },
      { keys: ['O'], label: 'Choose the street side' },
      { keys: ['[ ]'], label: 'Turn the building (in the Building tool)' },
      { keys: ['T'], label: 'Try it: let the agents use the draft' },
      { keys: ['Space', 'drag'], label: 'Pan the view (or the middle button)' },
      { keys: ['+ -'], label: 'Zoom in and out (or the wheel)' },
      { keys: ['?'], label: 'Show these shortcuts' },
    ],
  },
];
