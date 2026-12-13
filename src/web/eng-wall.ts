import type { BuildState, FileCard } from '../core/codeboard';
import { drawBaked } from './baked';
import { onWallSlope } from './whiteboard';

/**
 * The pinboard on Engineering's back wall: one index card per file the agents touched, newest top
 * left, a blue line per edit and a grey one for a file only read, and a pin that turns with the last
 * build (green pass, red fail, mustard running). Drawn pixel by pixel on the wall's 2:1 slope, the
 * same height as the status screen beside it.
 */

export const PIN_W = 38;
export const PIN_H = 20;
const CARD_W = 9;
const CARD_H = 6;
const COLS = 3;
const ROWS = 2;

export interface PinCard {
  /** Top-left of the card on the board, in board pixels. */
  readonly x: number;
  readonly y: number;
  /** Text lines: one per edit kind (blue), or grey for a file only read. */
  readonly lines: readonly string[];
  readonly pin: string;
}

const PIN_BY_BUILD: Readonly<Record<BuildState, string>> = { pass: '#55d68a', fail: '#e05d5d', running: '#ffd86b', none: '#f28bb0' };
const READ_PIN = '#a3aebb';
const EDIT_LINE = '#5ea8f0';
const READ_LINE = '#a3aebb';

const hash = (s: string): number => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

/** Cards for up to six files, newest first, laid out in two rows of three with a little hand-pinned jitter. */
export function pinCards(files: readonly FileCard[], build: BuildState): PinCard[] {
  return files.slice(0, COLS * ROWS).map((f, i) => {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const jitter = hash(f.name) % 2;
    const edited = f.edits > 0;
    const lines = edited ? (f.added + f.removed > 20 ? [EDIT_LINE, EDIT_LINE] : [EDIT_LINE]) : [READ_LINE];
    return { x: 3 + col * (CARD_W + 3), y: 3 + row * (CARD_H + 3) + jitter, lines, pin: edited ? PIN_BY_BUILD[build] : READ_PIN };
  });
}

const FRAME = '#b8834f';
const FRAME_DARK = '#8a5a3c';
const CORK = '#cfa874';
const CORK_SPECK = '#b38652';
const CARD = '#fbf6ee';
const CARD_EDGE = '#ddd0bb';

/** Draw the board with its top-left corner at screen (ox, oy) on the back wall (`slope` 1) or the left wall (-1). */
export function drawPinboard(ctx: CanvasRenderingContext2D, ox: number, oy: number, files: readonly FileCard[], build: BuildState, slope: 1 | -1 = 1): void {
  const cards = pinCards(files, build);
  const reach = PIN_H + PIN_W / 2;
  drawBaked(ctx, `pinboard|${slope}|${JSON.stringify(cards)}`, { x0: ox, y0: oy - reach, x1: ox + PIN_W, y1: oy + reach }, (g) => paintPinboard(g, ox, oy, cards, slope));
}

function paintPinboard(ctx: CanvasRenderingContext2D, ox: number, oy: number, cards: ReturnType<typeof pinCards>, slope: 1 | -1): void {
  const px = (x: number, y: number, fill: string): void => {
    const [sx, sy] = onWallSlope(x, y, slope);
    ctx.fillStyle = fill;
    ctx.fillRect(ox + sx, oy + sy, 1, 1);
  };
  for (let y = 0; y < PIN_H; y++) {
    for (let x = 0; x < PIN_W; x++) {
      const edge = x === 0 || y === 0 || x === PIN_W - 1 || y === PIN_H - 1;
      const speck = (x * 7 + y * 13) % 17 === 0;
      px(x, y, edge ? (y === PIN_H - 1 || x === PIN_W - 1 ? FRAME_DARK : FRAME) : speck ? CORK_SPECK : CORK);
    }
  }
  for (const c of cards) {
    for (let y = 0; y < CARD_H; y++) for (let x = 0; x < CARD_W; x++) px(c.x + x, c.y + y, y === CARD_H - 1 ? CARD_EDGE : CARD);
    c.lines.forEach((line, i) => {
      for (let x = 1; x < CARD_W - 2 - i * 2; x++) px(c.x + x, c.y + 2 + i * 2, line);
    });
    px(c.x + 4, c.y, c.pin);
  }
}
