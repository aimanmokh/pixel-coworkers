import type { TodoItem } from '../core/types';
import { fitText, textPixels } from './pixel-font';

/**
 * The plan on the back-wall whiteboard, in the 5x7 pixel font, slanted along the wall: a progress
 * header and the tasks that matter now (in progress, then pending, then done), so you can read an
 * agent's todo list from across the office.
 */

export type Mark = 'doing' | 'todo' | 'done';

export interface BoardLines {
  readonly header: string;
  readonly items: readonly { readonly mark: Mark; readonly text: string }[];
}

const ORDER: Readonly<Record<TodoItem['status'], number>> = { in_progress: 0, pending: 1, completed: 2 };
const MARK: Readonly<Record<TodoItem['status'], Mark>> = { in_progress: 'doing', pending: 'todo', completed: 'done' };

export function boardLines(todos: readonly TodoItem[], maxChars: number, maxLines: number): BoardLines {
  if (todos.length === 0) return { header: 'NO PLAN YET', items: [] };
  const done = todos.filter((x) => x.status === 'completed').length;
  const items = [...todos]
    .sort((a, b) => ORDER[a.status] - ORDER[b.status])
    .slice(0, maxLines)
    .map((x) => ({ mark: MARK[x.status], text: fitText(x.text.toUpperCase(), maxChars) }));
  return { header: `PLAN ${done}/${todos.length}`, items };
}

/** A pixel on the back wall's face: x along the wall drops half a pixel per pixel (the 2:1 slope). */
export function onWallSlope(x: number, y: number): [number, number] {
  return [x, y + Math.floor(x / 2)];
}

const MARK_COLOUR: Readonly<Record<Mark, string>> = { doing: '#d9822b', todo: '#5b5866', done: '#3f8f55' };
const INK = '#2f3a63';

/** Draw the board's text with its top-left at screen (ox, oy) on the wall face. */
export function drawBoardText(ctx: CanvasRenderingContext2D, lines: BoardLines, ox: number, oy: number, lineH: number): void {
  plot(ctx, textPixels(lines.header, 0, 0, 1), ox, oy, INK);
  lines.items.forEach((item, i) => {
    const y = 10 + i * lineH;
    plot(ctx, [[0, y + 2], [1, y + 2], [0, y + 3], [1, y + 3], [0, y + 4], [1, y + 4]], ox, oy, MARK_COLOUR[item.mark]);
    plot(ctx, textPixels(item.text, 4, y, 1), ox, oy, item.mark === 'done' ? MARK_COLOUR.done : '#3b3946');
  });
}

function plot(ctx: CanvasRenderingContext2D, pts: readonly (readonly [number, number])[], ox: number, oy: number, fill: string): void {
  ctx.fillStyle = fill;
  for (const [x, y] of pts) {
    const [sx, sy] = onWallSlope(x, y);
    ctx.fillRect(ox + sx, oy + sy, 1, 1);
  }
}
