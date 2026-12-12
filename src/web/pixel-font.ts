/**
 * A 5x7 pixel font (capitals, digits, a little punctuation) for name tags and floor decals, so
 * in-scene words are pixel art like everything around them. Each glyph is 7 rows of 5 bits; the
 * advance is 6 (1 px gap). Lower case is drawn as capitals; unknown characters as a small box.
 */

const G: Readonly<Record<string, string>> = {
  A: '01110 10001 10001 11111 10001 10001 10001',
  B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110',
  D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111',
  F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01111',
  H: '10001 10001 10001 11111 10001 10001 10001',
  I: '01110 00100 00100 00100 00100 00100 01110',
  J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001',
  L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001',
  N: '10001 11001 10101 10011 10001 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101',
  R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 10101 01010',
  X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100',
  Z: '11111 00001 00010 00100 01000 10000 11111',
  '0': '01110 10001 10011 10101 11001 10001 01110',
  '1': '00100 01100 00100 00100 00100 00100 01110',
  '2': '01110 10001 00001 00010 00100 01000 11111',
  '3': '11110 00001 00001 01110 00001 00001 11110',
  '4': '00010 00110 01010 10010 11111 00010 00010',
  '5': '11111 10000 11110 00001 00001 10001 01110',
  '6': '00110 01000 10000 11110 10001 10001 01110',
  '7': '11111 00001 00010 00100 01000 01000 01000',
  '8': '01110 10001 10001 01110 10001 10001 01110',
  '9': '01110 10001 10001 01111 00001 00010 01100',
  ' ': '00000 00000 00000 00000 00000 00000 00000',
  '-': '00000 00000 00000 01110 00000 00000 00000',
  '.': '00000 00000 00000 00000 00000 01100 01100',
  ',': '00000 00000 00000 00000 01100 00100 01000',
  "'": '00100 00100 01000 00000 00000 00000 00000',
  '&': '01100 10010 10100 01000 10101 10010 01101',
  '+': '00000 00100 00100 11111 00100 00100 00000',
  '/': '00001 00010 00010 00100 01000 01000 10000',
  '!': '00100 00100 00100 00100 00100 00000 00100',
  '?': '01110 10001 00001 00110 00100 00000 00100',
  ':': '00000 01100 01100 00000 01100 01100 00000',
  '·': '00000 00000 00000 01100 01100 00000 00000',
  '…': '00000 00000 00000 00000 00000 00000 10101',
  _: '00000 00000 00000 00000 00000 00000 11111',
  '#': '01010 11111 01010 01010 01010 11111 01010',
};
const UNKNOWN = '11111 10001 10001 10001 10001 10001 11111';

export const GLYPH_W = 5;
export const GLYPH_H = 7;
export const ADVANCE = 6;

/** The lit pixels of one character as [x, y] pairs. */
export function glyph(ch: string): Array<[number, number]> {
  const rows = (G[ch.toUpperCase()] ?? UNKNOWN).split(' ');
  const out: Array<[number, number]> = [];
  rows.forEach((row, y) => [...row].forEach((bit, x) => bit === '1' && out.push([x, y])));
  return out;
}

/** Width in font pixels (no trailing gap). */
export function textWidth(text: string): number {
  return text.length === 0 ? 0 : text.length * ADVANCE - 1;
}

/** Shorten to at most `max` characters, ending in … when cut. */
export function fitText(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, Math.max(0, max - 1))}…`;
}

/** Every lit pixel of a line of text, `px` screen pixels per font pixel, with (x, y) the top-left. */
export function textPixels(text: string, x: number, y: number, px: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  [...text].forEach((ch, i) => {
    for (const [gx, gy] of glyph(ch)) out.push([x + (i * ADVANCE + gx) * px, y + gy * px]);
  });
  return out;
}

/** Draw text with a 1-font-pixel outline all round (outline first, then the fill). */
export function drawPixelText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, fill: string, outline: string | null): void {
  const pts = textPixels(text, Math.round(x), Math.round(y), px);
  if (outline) {
    ctx.fillStyle = outline;
    for (const [sx, sy] of pts) ctx.fillRect(sx - px, sy - px, px * 3, px * 3);
  }
  ctx.fillStyle = fill;
  for (const [sx, sy] of pts) ctx.fillRect(sx, sy, px, px);
}
