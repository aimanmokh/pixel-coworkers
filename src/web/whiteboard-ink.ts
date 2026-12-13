import { BOARD_ROWS, type BoardRow } from './whiteboard';
import { fitBoard } from './whiteboard-fit';
import { timed } from './frame-probe';
import { boardOcclusion } from './board-occluder';
import { boardBox, takeBoardWriting, type BoardPlacement, type Box, type StageView } from './whiteboard-text';

/**
 * Writes the whiteboard's rows on the stage (see whiteboard-text): a tick box and the task in a
 * plain sans-serif, dark marker on white (done rows a shade lighter beside their tick), sheared to
 * the wall, cut out wherever something stands in front of the board (board-occluder). With no plan, the
 * lead's helpers are written the same way, a ✓, ▶ or ✗ in place of the tick box. In stream-safe mode the rows are marker strokes, not words.
 */

const FONT = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
const INK = '#18204a';
const DONE_INK = '#3d4560';
const BLUE = '#2456b8';
const GREEN = '#21804a';
const FRESH = '#3fcf74';
const FAILED = '#b8323a';

let layer: HTMLCanvasElement | null = null;

function canvasOf(c: HTMLCanvasElement | null, w: number, h: number): HTMLCanvasElement {
  const out = c ?? document.createElement('canvas');
  if (out.width < w || out.height < h) [out.width, out.height] = [Math.max(out.width, w), Math.max(out.height, h)];
  return out;
}

/** Write this frame's board (if one was drawn) onto the stage, over the blitted scene. */
export function drawBoardWriting(ctx: CanvasRenderingContext2D, v: StageView, safe: boolean): void {
  timed('board writing', () => writeBoard(ctx, v, safe));
}

function writeBoard(ctx: CanvasRenderingContext2D, v: StageView, safe: boolean): void {
  const p = takeBoardWriting();
  const covered = boardOcclusion();
  if (!p || !covered) return;
  const box = boardBox(p);
  const [w, h] = [Math.ceil(box.w * v.scale), Math.ceil(box.h * v.scale)];
  layer = canvasOf(layer, w, h);
  const l = layer.getContext('2d')!;
  l.setTransform(1, 0, 0, 1, 0, 0);
  l.clearRect(0, 0, layer.width, layer.height);
  l.save();
  l.setTransform(v.scale, (p.slope * v.scale) / 2, 0, v.scale, (p.origin[0] - box.x) * v.scale, (p.origin[1] - box.y) * v.scale);
  l.beginPath();
  l.rect(0, 0, p.width, p.height);
  l.clip();
  writeRows(l, p, safe);
  l.restore();
  cutOut(l, covered.layer, box, v.scale);
  ctx.drawImage(layer, 0, 0, w, h, v.ox + box.x * v.scale, v.oy + box.y * v.scale, w, h);
}

/** Take the writing off whatever stands over the board (the occluder layer, one pixel per scene pixel). */
function cutOut(l: CanvasRenderingContext2D, covering: HTMLCanvasElement, box: Box, scale: number): void {
  l.setTransform(1, 0, 0, 1, 0, 0);
  l.globalCompositeOperation = 'destination-out';
  l.imageSmoothingEnabled = false;
  l.drawImage(covering, 0, 0, box.w, box.h, 0, 0, box.w * scale, box.h * scale);
  l.globalCompositeOperation = 'source-over';
}

function writeRows(l: CanvasRenderingContext2D, p: BoardPlacement, safe: boolean): void {
  const rh = p.height / BOARD_ROWS;
  const maxSize = Math.min(10.5, rh * 0.8);
  const countW = writeCount(l, p, maxSize * 0.8);
  if (p.rows.length === 0) return void blankBoard(l, rh, maxSize);
  const tickW = maxSize * 0.72;
  const x = 1.5 + tickW + 2.5;
  const room = p.width - x - 1 - countW;
  const fit = fitBoard(p.rows.map((r) => r.text), room, rh, maxSize, (t, size) => {
    l.font = `700 ${size}px ${FONT}`;
    return l.measureText(t).width;
  });
  p.rows.forEach((row, i) => {
    const lines = fit.lines[i] ?? [row.text];
    const top = rh * i + (rh - fit.size * (lines.length === 2 ? 2.08 : 1)) / 2;
    const base = top + fit.size * 0.86;
    if (row.glyph) helperMark(l, row, 1.5, base, fit.size);
    else tickBox(l, row, 1.5, base - tickW, tickW, p.t);
    if (safe) return void stroke(l, x, base - fit.size * 0.32, Math.min(room, 18 + ((i * 23) % 34)), row.mark);
    lines.forEach((line, k) => writeText(l, row, line, x, base + k * fit.size * 1.08, fit.size));
  });
}

/** No plan yet: a faint note, so an empty board reads as waiting rather than broken. */
function blankBoard(l: CanvasRenderingContext2D, rh: number, size: number): void {
  l.font = `italic 500 ${size}px ${FONT}`;
  l.fillStyle = '#9a9fae';
  l.fillText('no plan yet', 3, rh * 0.76);
}

function writeCount(l: CanvasRenderingContext2D, p: BoardPlacement, size: number): number {
  if (!p.count) return 0;
  l.font = `700 ${size}px ${FONT}`;
  l.fillStyle = BLUE;
  l.textAlign = 'right';
  l.fillText(p.count, p.width - 1, size * 0.95);
  l.textAlign = 'left';
  return l.measureText(p.count).width + 4;
}

function writeText(l: CanvasRenderingContext2D, row: BoardRow, text: string, x: number, base: number, size: number): void {
  l.font = `${row.mark === 'doing' ? 700 : 600} ${size}px ${FONT}`;
  l.fillStyle = row.mark === 'done' ? DONE_INK : INK;
  l.fillText(text, x, base);
}

function stroke(l: CanvasRenderingContext2D, x: number, y: number, len: number, mark: BoardRow['mark']): void {
  l.fillStyle = mark === 'done' ? DONE_INK : INK;
  l.fillRect(x, y - 0.6, Math.max(4, len), 1.2);
}

/** A helper's mark where a task's tick box would be: ✓ green when done, ▶ blue while running, ✗ when it failed. */
function helperMark(l: CanvasRenderingContext2D, row: BoardRow, x: number, base: number, size: number): void {
  l.font = `700 ${size}px ${FONT}`;
  l.fillStyle = row.mark === 'done' ? GREEN : row.mark === 'doing' ? BLUE : FAILED;
  l.fillText(row.glyph ?? '', x, base);
}

/** The row's tick box: open, half-filled in blue for the task in hand, ticked in green when done. Returns its width. */
function tickBox(l: CanvasRenderingContext2D, row: BoardRow, x: number, y: number, s: number, t: number): number {
  l.strokeStyle = INK;
  l.lineWidth = 0.7;
  l.strokeRect(x, y, s, s);
  if (row.mark === 'doing') {
    l.fillStyle = BLUE;
    l.fillRect(x + 1, y + 1, s - 2, s - 2);
  } else if (row.mark === 'done') {
    l.strokeStyle = row.fresh && Math.floor(t / 300) % 2 === 1 ? FRESH : GREEN;
    l.lineWidth = 1.1;
    l.beginPath();
    l.moveTo(x + s * 0.15, y + s * 0.5);
    l.lineTo(x + s * 0.42, y + s * 0.8);
    l.lineTo(x + s * 1.05, y - s * 0.1);
    l.stroke();
  }
  return s;
}
