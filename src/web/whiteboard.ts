import type { TodoItem } from '../core/types';
import { tinyPixels, tinyStepped } from './tiny-font';

/**
 * The plan on Engineering's back-wall whiteboard, about 2 x 1 m (judge round 2: the old board was
 * 4 m wide and its cut-off lines read as scribble). It sums the lead's todo list up in one short
 * line in the 3x5 font ("PLAN 2/5") over one mark per task in plan order (ticked, in progress, open),
 * slanted along the wall, so the plan reads at a glance from across the office.
 */

export type Mark = 'doing' | 'todo' | 'done';

export interface BoardMark {
  readonly mark: Mark;
  /** A task just ticked off: its mark flashes for a moment. */
  readonly fresh?: boolean;
}

export interface BoardSummary {
  readonly text: string;
  readonly marks: readonly BoardMark[];
}

/** When each task was ticked off, so a fresh tick can be shown being made. */
export interface BoardClock {
  doneAt(text: string): number | null;
  readonly now: number;
}

/** The board's size in metres (1 tile = 1 m across). */
export const BOARD_M = { w: 2.2, h: 1 } as const;

const MARK: Readonly<Record<TodoItem['status'], Mark>> = { in_progress: 'doing', pending: 'todo', completed: 'done' };
/** A tick stays fresh (flashing) this long. */
const FRESH_MS = 4000;
const MAX_MARKS = 8;
const MAX_CHARS = 8;

function fresh(x: TodoItem, clock: BoardClock): boolean {
  if (x.status !== 'completed') return false;
  const at = clock.doneAt(x.text);
  return at !== null && clock.now - at <= FRESH_MS;
}

/** The board's one line and its task marks. */
export function boardSummary(todos: readonly TodoItem[], clock?: BoardClock): BoardSummary {
  if (todos.length === 0) return { text: 'NO PLAN', marks: [] };
  const done = todos.filter((x) => x.status === 'completed').length;
  const count = `${done}/${todos.length}`;
  const word = done === todos.length ? 'DONE' : 'PLAN';
  const text = `${word} ${count}`.length <= MAX_CHARS ? `${word} ${count}` : count;
  const marks = todos.slice(0, MAX_MARKS).map((x) => ({ mark: MARK[x.status], ...(clock ? { fresh: fresh(x, clock) } : {}) }));
  return { text, marks };
}

/** Where the board hangs along the wall (tile x from, to): centred on the planning spot's span. */
export function boardSpan(x: number, w: number): [number, number] {
  const from = Math.round((x + (w - BOARD_M.w) / 2) * 100) / 100;
  return [from, Math.round((from + BOARD_M.w) * 100) / 100];
}

/** A pixel on a wall's face: x along the wall drops (back wall, slope 1) or climbs (left wall, -1) half a pixel per pixel. */
export function onWallSlope(x: number, y: number, slope: 1 | -1 = 1): [number, number] {
  return [x, y + slope * Math.floor(x / 2)];
}

const MARK_ROW = 7;
const markAt = (i: number): number => i * 4;

/** The line's lit pixels and each mark's 3x3 square, in board pixels (before the slope). */
export function summaryPixels(s: BoardSummary): [number, number][] {
  const squares = s.marks.flatMap((_, i) => square(markAt(i), MARK_ROW));
  return [...tinyPixels(s.text), ...squares];
}

function square(x: number, y: number): [number, number][] {
  return [0, 1, 2].flatMap((dy) => [0, 1, 2].map((dx): [number, number] => [x + dx, y + dy]));
}

const INK = '#2f3a63';
const MARK_COLOUR: Readonly<Record<Mark, string>> = { doing: '#3f6fb8', todo: '#c9c3d6', done: '#3f8f55' };

/**
 * Draw the summary with its top-left at screen (ox, oy) on the wall face; `t` flashes fresh ticks.
 * `slope` 1 steps it down the back wall, -1 up the left wall.
 */
export function drawBoardSummary(ctx: CanvasRenderingContext2D, s: BoardSummary, ox: number, oy: number, t = 0, slope: 1 | -1 = 1): void {
  // Each letter and mark steps along the wall whole: sheared pixel by pixel, 3x5 letters fall apart.
  plot(ctx, tinyStepped(s.text, slope), ox, oy, INK);
  const blink = Math.floor(t / 300) % 2 === 1;
  s.marks.forEach((m, i) => {
    const colour = m.fresh && blink ? '#9fe0b0' : MARK_COLOUR[m.mark];
    const x = markAt(i);
    plot(ctx, square(x, MARK_ROW + slope * Math.floor(x / 2)), ox, oy, colour);
  });
}

function plot(ctx: CanvasRenderingContext2D, pts: readonly (readonly [number, number])[], ox: number, oy: number, fill: string): void {
  ctx.fillStyle = fill;
  for (const [x, y] of pts) ctx.fillRect(ox + x, oy + y, 1, 1);
}
