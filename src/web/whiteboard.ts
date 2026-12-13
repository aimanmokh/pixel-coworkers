import type { MemberState, TeamMember } from '../core/progress';
import type { TodoItem } from '../core/types';

/**
 * The plan on Engineering's whiteboard (client request: big again, real rows, a normal font). The
 * board shows up to three of the lead's todo rows, each with its tick box (ticked, in progress,
 * open), and the done count in its corner. The rows are written in a plain sans-serif at screen
 * resolution (whiteboard-text), sheared to the wall's slope, so they read at fit zoom.
 */

export type Mark = 'doing' | 'todo' | 'done';

export interface BoardRow {
  readonly text: string;
  readonly mark: Mark;
  /** A task just ticked off: its tick flashes for a moment. */
  readonly fresh: boolean;
  /** A helper row: written as this mark (✓ done, ▶ running, ✗ failed) in place of a tick box. */
  readonly glyph?: string;
}

/** When each task was ticked off, so a fresh tick can be shown being made. */
export interface BoardClock {
  doneAt(text: string): number | null;
  readonly now: number;
}

/** Three rows: big enough to read at fit zoom (the client's test), with the task in hand among them. */
export const BOARD_ROWS = 3;

const MARK: Readonly<Record<TodoItem['status'], Mark>> = { in_progress: 'doing', pending: 'todo', completed: 'done' };
/** A tick stays fresh (flashing) this long. */
const FRESH_MS = 4000;

function fresh(x: TodoItem, clock?: BoardClock): boolean {
  if (!clock || x.status !== 'completed') return false;
  const at = clock.doneAt(x.text);
  return at !== null && clock.now - at <= FRESH_MS;
}

/** The first row shown: the one before the task in hand, or the last rows once all are done. */
export function rowWindow(todos: readonly TodoItem[]): number {
  const open = todos.findIndex((x) => x.status !== 'completed');
  const focus = open < 0 ? todos.length : open;
  return Math.max(0, Math.min(focus - 1, todos.length - BOARD_ROWS));
}

/** The rows written on the board. */
export function boardRows(todos: readonly TodoItem[], clock?: BoardClock): BoardRow[] {
  const from = rowWindow(todos);
  return todos.slice(from, from + BOARD_ROWS).map((x) => ({ text: x.text, mark: MARK[x.status], fresh: fresh(x, clock) }));
}

/** "done/total" for the board's corner, or nothing without a plan. */
export function boardCount(todos: readonly TodoItem[]): string {
  return todos.length === 0 ? '' : `${todos.filter((x) => x.status === 'completed').length}/${todos.length}`;
}

const HELPER: Readonly<Record<MemberState, { readonly glyph: string; readonly mark: Mark; readonly status: TodoItem['status'] }>> = {
  done: { glyph: '✓', mark: 'done', status: 'completed' },
  working: { glyph: '▶', mark: 'doing', status: 'in_progress' },
  failed: { glyph: '✗', mark: 'todo', status: 'completed' },
};

/** The lead's helpers as board rows (with no plan to show), the running ones kept in view. */
export function helperRows(team: readonly TeamMember[]): BoardRow[] {
  const from = rowWindow(team.map((m) => ({ text: m.label, status: HELPER[m.state].status })));
  return team.slice(from, from + BOARD_ROWS).map((m) => ({ text: m.label, mark: HELPER[m.state].mark, fresh: false, glyph: HELPER[m.state].glyph }));
}

export interface BoardContent {
  readonly rows: readonly BoardRow[];
  readonly count: string;
}

/** What the board says: the todo plan; with none, the helpers at work; with neither, nothing ("no plan yet"). */
export function boardContent(todos: readonly TodoItem[], team: readonly TeamMember[], clock?: BoardClock): BoardContent {
  if (todos.length > 0 || team.length === 0) return { rows: boardRows(todos, clock), count: boardCount(todos) };
  return { rows: helperRows(team), count: `${team.filter((m) => m.state !== 'working').length}/${team.length}` };
}

/** The text cut to `width` with an ellipsis when it does not fit. */
export function fitText(text: string, width: number, measure: (s: string) => number): string {
  if (measure(text) <= width) return text;
  let n = text.length;
  while (n > 0 && measure(`${text.slice(0, n).trimEnd()}…`) > width) n--;
  return `${text.slice(0, n).trimEnd()}…`;
}

/** A pixel on a wall's face: x along the wall drops (back wall, slope 1) or climbs (left wall, -1) half a pixel per pixel. */
export function onWallSlope(x: number, y: number, slope: 1 | -1 = 1): [number, number] {
  return [x, y + slope * Math.floor(x / 2)];
}
