import { BOARD_ROWS, fitText, type BoardRow } from './whiteboard';
import { boardBox, boardMask, takeBoardWriting, type BoardPlacement, type StageView } from './whiteboard-text';

/**
 * Writes the whiteboard's rows on the stage (see whiteboard-text): a tick box and the task in a
 * plain sans-serif, dark marker on white (done rows a shade lighter beside their tick), sheared to
 * the wall, masked to the board pixels that
 * still show. In stream-safe mode the rows are marker strokes, not words.
 */

const FONT = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
const INK = '#18204a';
const DONE_INK = '#3d4560';
const BLUE = '#2456b8';
const GREEN = '#21804a';
const FRESH = '#3fcf74';

let layer: HTMLCanvasElement | null = null;
let maskLayer: HTMLCanvasElement | null = null;

function canvasOf(c: HTMLCanvasElement | null, w: number, h: number): HTMLCanvasElement {
  const out = c ?? document.createElement('canvas');
  if (out.width < w || out.height < h) [out.width, out.height] = [Math.max(out.width, w), Math.max(out.height, h)];
  return out;
}

/** Write this frame's board (if one was drawn) onto the stage, over the blitted scene. */
export function drawBoardWriting(ctx: CanvasRenderingContext2D, scene: HTMLCanvasElement, v: StageView, safe: boolean): void {
  const p = takeBoardWriting();
  const g = scene.getContext('2d');
  if (!p || !g) return;
  const box = boardBox(p);
  const mask = boardMask(g.getImageData(box.x, box.y, box.w, box.h).data, box, p);
  const [w, h] = [Math.ceil(box.w * v.scale), Math.ceil(box.h * v.scale)];
  layer = canvasOf(layer, w, h);
  const l = layer.getContext('2d')!;
  l.setTransform(1, 0, 0, 1, 0, 0);
  l.clearRect(0, 0, layer.width, layer.height);
  l.setTransform(v.scale, (p.slope * v.scale) / 2, 0, v.scale, (p.origin[0] - box.x) * v.scale, (p.origin[1] - box.y) * v.scale);
  writeRows(l, p, safe);
  clipToMask(l, mask, box.w, box.h, v.scale);
  ctx.drawImage(layer, 0, 0, w, h, v.ox + box.x * v.scale, v.oy + box.y * v.scale, w, h);
}

function clipToMask(l: CanvasRenderingContext2D, mask: Uint8ClampedArray, w: number, h: number, scale: number): void {
  maskLayer = canvasOf(maskLayer, w, h);
  const m = maskLayer.getContext('2d')!;
  const img = m.createImageData(w, h);
  mask.forEach((a, i) => (img.data[i * 4 + 3] = a));
  m.putImageData(img, 0, 0);
  l.setTransform(1, 0, 0, 1, 0, 0);
  l.globalCompositeOperation = 'destination-in';
  l.imageSmoothingEnabled = false;
  l.drawImage(maskLayer, 0, 0, w, h, 0, 0, w * scale, h * scale);
  l.globalCompositeOperation = 'source-over';
}

function writeRows(l: CanvasRenderingContext2D, p: BoardPlacement, safe: boolean): void {
  const rh = p.height / BOARD_ROWS;
  const size = Math.min(10.5, rh * 0.8);
  const countW = writeCount(l, p, size * 0.8);
  if (p.rows.length === 0) return void blankBoard(l, rh, size);
  p.rows.forEach((row, i) => {
    const base = rh * i + rh * 0.76;
    const tick = tickBox(l, row, 1.5, base - size * 0.72, size * 0.72, p.t);
    const x = 1.5 + tick + 2.5;
    const room = p.width - x - 1 - (i === 0 ? countW : 0);
    if (safe) return void stroke(l, x, base - size * 0.32, Math.min(room, 18 + ((i * 23) % 34)), row.mark);
    writeText(l, row, x, base, room, size);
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

function writeText(l: CanvasRenderingContext2D, row: BoardRow, x: number, base: number, room: number, size: number): void {
  l.font = `${row.mark === 'doing' ? 700 : 600} ${size}px ${FONT}`;
  l.fillStyle = row.mark === 'done' ? DONE_INK : INK;
  l.fillText(fitText(row.text, room, (s) => l.measureText(s).width), x, base);
}

function stroke(l: CanvasRenderingContext2D, x: number, y: number, len: number, mark: BoardRow['mark']): void {
  l.fillStyle = mark === 'done' ? DONE_INK : INK;
  l.fillRect(x, y - 0.6, Math.max(4, len), 1.2);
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
