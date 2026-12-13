import type { Box } from './bubble-layout';
import type { Card, Character } from './character';
import { C, font, headAnchor, panel, type View } from './overlay';
import { placeTermCard } from './overlay-place';
import { STATUS_COLOURS } from './status-tone';
import { displaySwatch } from './swatch';

/**
 * The terminal pop-up (audit BACK-04): the command someone runs and its last lines. It sits over open
 * sky or lawn near them, never over the rooms, with a stepped line back to their head; when people
 * are small on screen (the fit view) it folds to a ">_" chip over the head.
 */

export interface TermPlace {
  /** Is this screen point over the building (floor or walls)? */
  readonly building: (x: number, y: number) => boolean;
  /** Overlay boxes already used (other cards, the page's own controls). */
  readonly taken: readonly Box[];
  /** People are small on screen: show the chip, not the pop-up. */
  readonly compact: boolean;
  readonly margin: number;
}

const INK = '#1b1622';
/** 7x5 ">_" glyph for the chip. */
const PROMPT = ['1000000', '0100000', '0010000', '0100000', '1001111'];

const rowsOf = (card: Card): { text: string; color: string }[] => [{ text: card.title, color: '#ffffff' }, ...card.output.slice(-4).map((t) => ({ text: t, color: card.failed ? C.del : C.term }))];

/** A stepped line in the card's colour from the card's edge to the head, ending in a small square. */
function drawTermLeader(ctx: CanvasRenderingContext2D, box: Box, [ax, ay]: readonly [number, number], colour: string, d: number): void {
  const u = Math.max(1, Math.round(2 * d));
  const fx = Math.min(Math.max(ax, box.x + 4 * u), box.x + box.w - 4 * u);
  const fy = Math.min(Math.max(ay, box.y), box.y + box.h);
  const steps = Math.max(1, Math.round(Math.hypot(ax - fx, ay - fy) / u));
  ctx.fillStyle = INK;
  for (let i = 0; i <= steps; i++) ctx.fillRect(Math.round(fx + ((ax - fx) * i) / steps) - u, Math.round(fy + ((ay - fy) * i) / steps) - u, 3 * u, 3 * u);
  ctx.fillStyle = colour;
  for (let i = 0; i <= steps; i++) ctx.fillRect(Math.round(fx + ((ax - fx) * i) / steps), Math.round(fy + ((ay - fy) * i) / steps), u, u);
  ctx.fillRect(Math.round(ax - u), Math.round(ay - u), 2 * u, 2 * u);
}

/** The folded pop-up: a small ink chip with ">_" in the card's colour, just over the head. */
function drawTermChip(ctx: CanvasRenderingContext2D, [ax, ay]: readonly [number, number], colour: string, d: number, taken: readonly Box[]): Box {
  const px = Math.max(1, Math.round(1.5 * d));
  const w = 11 * px;
  const h = 9 * px;
  const x = Math.round(ax - w / 2);
  const clear = (y: number): boolean => !taken.some((b) => x < b.x + b.w && b.x < x + w && y < b.y + b.h && b.y < y + h);
  const y = [0, 1, 2].map((k) => Math.round(ay - h - 3 * px - k * (h + px))).find(clear) ?? Math.round(ay - h - 3 * px);
  panel(ctx, x, y, w, h, INK, colour, px);
  ctx.fillStyle = colour;
  ctx.fillRect(Math.round(ax - px), y + h + px, 2 * px, Math.max(px, Math.round(ay - y - h - px)));
  ctx.fillStyle = C.term;
  PROMPT.forEach((row, gy) => [...row].forEach((bit, gx) => bit === '1' && ctx.fillRect(x + (2 + gx) * px, y + (2 + gy) * px, px, px)));
  return { x: x - px, y: y - px, w: w + 2 * px, h: h + 2 * px };
}

/** Draw someone's terminal pop-up (or its chip); returns its box, so tags and bubbles keep clear of it. */
export function drawTermCard(ctx: CanvasRenderingContext2D, v: View, ch: Character, card: Card, now: number, safe: boolean, place: TermPlace): Box {
  const d = v.dpr;
  const colour = card.failed ? STATUS_COLOURS.error : displaySwatch(ch.palette.shirt);
  const anchor = headAnchor(v, ch);
  if (place.compact) return drawTermChip(ctx, anchor, colour, d, place.taken);
  const lh = Math.round(13 * d);
  const pad = Math.round(7 * d);
  const b = Math.round(2 * d);
  const width = Math.round(250 * d);
  const rows = rowsOf(card);
  const h = pad * 2 + lh + rows.length * lh;
  const box = placeTermCard(anchor, { w: width + 2 * b, h: h + 2 * b }, { width: v.width, height: v.height, margin: place.margin }, place.building, place.taken);
  drawTermLeader(ctx, box, anchor, colour, d);
  const [x, y] = [box.x + b, box.y + b];
  panel(ctx, x, y, width, h, C.cardBg, colour, b);
  drawTermText(ctx, v, ch, rows, { x, y, width, h, pad, lh }, now, safe);
  return box;
}

const greek = (s: string): string => s.replace(/[^\s+\-$]/g, '▪');

function drawTermText(ctx: CanvasRenderingContext2D, v: View, ch: Character, rows: readonly { text: string; color: string }[], at: { x: number; y: number; width: number; h: number; pad: number; lh: number }, now: number, safe: boolean): void {
  const { x, y, width, h, pad, lh } = at;
  ctx.textBaseline = 'top';
  ctx.font = font(v, 10, 700);
  ctx.fillStyle = displaySwatch(ch.palette.shirt);
  ctx.fillText('TERMINAL', x + pad, y + pad);
  ctx.font = font(v, 10.5);
  const maxChars = Math.floor((width - pad * 2) / ctx.measureText('m').width);
  rows.forEach((r, i) => {
    ctx.fillStyle = r.color;
    const text = safe ? greek(r.text) : r.text;
    ctx.fillText(text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text, x + pad, y + pad + lh + i * lh);
  });
  if (Math.floor(now / 500) % 2 !== 0) return;
  ctx.fillStyle = C.term;
  ctx.fillRect(x + pad, y + h - pad - 3 * v.dpr, 7 * v.dpr, 2 * v.dpr);
}
