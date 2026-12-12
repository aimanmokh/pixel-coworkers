import type { TodoItem } from '../core/types';
import { fitText, textPixels } from './pixel-font';

/**
 * The plan on the back-wall whiteboard, in the 5x7 pixel font, slanted along the wall: a progress
 * header and the tasks that matter now (in progress, then pending, then done), so you can read an
 * agent's todo list from across the office.
 */

export type Mark = 'doing' | 'todo' | 'done';

export interface BoardItem {
  readonly mark: Mark;
  readonly text: string;
  /** A task just ticked off: how far the marker has struck it through (0..1). */
  readonly fresh?: number;
}

export interface BoardLines {
  readonly header: string;
  readonly items: readonly BoardItem[];
}

/** When each task was ticked off, so a fresh tick can be shown being made. */
export interface BoardClock {
  doneAt(text: string): number | null;
  readonly now: number;
}

const ORDER: Readonly<Record<TodoItem['status'], number>> = { in_progress: 0, pending: 1, completed: 2 };
const MARK: Readonly<Record<TodoItem['status'], Mark>> = { in_progress: 'doing', pending: 'todo', completed: 'done' };
/** The marker takes this long to strike a task through... */
const STRIKE_MS = 600;
/** ...and the task stays on top of the board this long before settling below the open ones. */
const FRESH_MS = 4000;

function freshness(x: TodoItem, clock: BoardClock | undefined): number | null {
  if (!clock || x.status !== 'completed') return null;
  const at = clock.doneAt(x.text);
  if (at === null || clock.now - at > FRESH_MS) return null;
  return Math.min(1, Math.max(0, (clock.now - at) / STRIKE_MS));
}

export function boardLines(todos: readonly TodoItem[], maxChars: number, maxLines: number, clock?: BoardClock): BoardLines {
  if (todos.length === 0) return { header: 'NO PLAN YET', items: [] };
  const done = todos.filter((x) => x.status === 'completed').length;
  const rank = (x: TodoItem): number => (freshness(x, clock) !== null ? -1 : ORDER[x.status]);
  const items = [...todos]
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, maxLines)
    .map((x) => {
      const fresh = freshness(x, clock);
      return { mark: MARK[x.status], text: fitText(x.text.toUpperCase(), maxChars), ...(fresh !== null ? { fresh } : {}) };
    });
  return { header: `PLAN ${done}/${todos.length}`, items };
}

/** A pixel on the back wall's face: x along the wall drops half a pixel per pixel (the 2:1 slope). */
export function onWallSlope(x: number, y: number): [number, number] {
  return [x, y + Math.floor(x / 2)];
}

const MARK_COLOUR: Readonly<Record<Mark, string>> = { doing: '#d9822b', todo: '#5b5866', done: '#3f8f55' };
const INK = '#2f3a63';

/** The mark before a task: a nudging arrow for the one in progress, a square box otherwise. */
function markPixels(mark: Mark, y: number, t: number): [number, number][] {
  if (mark !== 'doing') return [[0, y + 2], [1, y + 2], [0, y + 3], [1, y + 3], [0, y + 4], [1, y + 4]];
  const dx = Math.floor(t / 500) % 2;
  return [[dx, y + 1], [dx, y + 2], [dx + 1, y + 2], [dx, y + 3], [dx + 1, y + 3], [dx + 2, y + 3], [dx, y + 4], [dx + 1, y + 4], [dx, y + 5]];
}

/** Draw the board's text with its top-left at screen (ox, oy) on the wall face; `t` animates the marks. */
export function drawBoardText(ctx: CanvasRenderingContext2D, lines: BoardLines, ox: number, oy: number, lineH: number, t = 0): void {
  plot(ctx, textPixels(lines.header, 0, 0, 1), ox, oy, INK);
  lines.items.forEach((item, i) => {
    const y = 10 + i * lineH;
    plot(ctx, markPixels(item.mark, y, t), ox, oy, MARK_COLOUR[item.mark]);
    const text = textPixels(item.text, 4, y, 1);
    plot(ctx, text, ox, oy, item.mark === 'done' ? MARK_COLOUR.done : '#3b3946');
    if (item.mark === 'done') plot(ctx, strike(text, y, item.fresh ?? 1), ox, oy, MARK_COLOUR.done);
  });
}

/** A marker stroke through the middle of a line of text, `progress` of the way across. */
function strike(text: readonly (readonly [number, number])[], y: number, progress: number): [number, number][] {
  const right = text.reduce((m, [x]) => Math.max(m, x), 4);
  const end = 3 + Math.round((right - 2) * progress);
  return Array.from({ length: Math.max(0, end - 3) }, (_, i) => [3 + i, y + 3] as [number, number]);
}

function plot(ctx: CanvasRenderingContext2D, pts: readonly (readonly [number, number])[], ox: number, oy: number, fill: string): void {
  ctx.fillStyle = fill;
  for (const [x, y] of pts) {
    const [sx, sy] = onWallSlope(x, y);
    ctx.fillRect(ox + sx, oy + sy, 1, 1);
  }
}
