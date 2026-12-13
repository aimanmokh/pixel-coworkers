import { REPLY_WIDTH } from '../core/text';
import { scrollTop, wrapFull } from './bubble-text';
import type { Bubble } from './character';
import { NEEDS_YOU, STATUS_COLOURS } from './status-tone';
import { typedExtent } from './overlay-place';

/**
 * One bubble family (docs/JUDGE-REVIEW.md B3): every bubble is the same pixel frame (a 2 px ink
 * border with clipped corners, one paper fill, a 1 px drop shadow) with a small pixel icon for its
 * kind, so a reply, a note from you or a question read apart without three different styles.
 * Measure first (for the layout), then paint where the layout put it.
 */

const MONO = '"Cascadia Mono", "JetBrains Mono", Consolas, ui-monospace, monospace';
const INK = '#1c1a26';
const PAPER = '#fffdf6';
const SHADOW = 'rgba(20,17,27,0.35)';
const MUTED = '#c9c3d6';

export type BubbleKind = Bubble['kind'];

/** Icon colour and the darker title ink of each kind. Amber is only for "needs you". */
const KIND: Readonly<Record<BubbleKind, { icon: string; title: string }>> = {
  speak: { icon: '#3a3550', title: '#3a3550' },
  note: { icon: '#6b9ac4', title: '#3f6fb8' },
  reply: { icon: '#3f9a8a', title: '#24806f' },
  thought: { icon: STATUS_COLOURS.thinking, title: '#5a4ac0' },
  think: { icon: STATUS_COLOURS.thinking, title: '#5a4ac0' },
  tag: { icon: '#5b6272', title: '#5b6272' },
  ask: { icon: NEEDS_YOU, title: '#8a5600' },
  zzz: { icon: '#7d83b8', title: '#7d83b8' },
};

/** 7x7 icons, one per kind. */
const ICONS: Readonly<Record<BubbleKind, string>> = {
  speak: '0111110 1000001 1000001 1010101 1000001 0111110 0100000',
  note: '1111111 1100011 1010101 1001001 1000001 1000001 1111111',
  reply: '1111100 1000110 1011101 1000001 1011101 1000001 1111111',
  thought: '0011000 0111110 1111111 1111111 0111110 0000000 0110000',
  think: '0011000 0111110 1111111 1111111 0111110 0000000 0110000',
  tag: '0000110 0001110 0001100 0011000 0110000 1110000 1100000',
  ask: '0010100 0010101 1010101 1011111 0111111 0111110 0011100',
  zzz: '1111111 0000010 0000100 0001000 0010000 0100000 1111111',
};

/** Readable width (characters) and font size of each kind; the text is never cut, the bubble grows taller (bubble-text.ts). */
const SIZES: Readonly<Record<BubbleKind, { max: number; size: number }>> = {
  thought: { max: 34, size: 13 },
  tag: { max: 30, size: 12.5 },
  speak: { max: 30, size: 13.5 },
  ask: { max: 28, size: 13.5 },
  note: { max: 34, size: 13.5 },
  reply: { max: REPLY_WIDTH, size: 13.5 },
  think: { max: 10, size: 12 },
  zzz: { max: 4, size: 12 },
};

export interface Measured {
  readonly kind: BubbleKind;
  readonly title: string;
  readonly lines: readonly string[];
  /** Characters shown so far (typing). */
  readonly shown: number;
  readonly w: number;
  readonly h: number;
  readonly unit: number;
  readonly lineH: number;
  readonly size: number;
  /** Text rows the bubble has room for: all of them, or fewer when it scrolls (windowed). */
  readonly rows: number;
  /** When the bubble finished typing, for its scroll clock. */
  readonly typedAt: number;
  /** Fewer rows than lines: the text scrolls. */
  readonly scrolls: boolean;
}

export const unitOf = (dpr: number): number => Math.max(2, Math.round(2 * dpr));
const font = (dpr: number, size: number, weight = 400): string => `${weight} ${Math.round(size * dpr)}px ${MONO}`;

const typeMsOf = (b: Bubble, total: number): number => Math.max(1, b.typeMs ?? total * 28);

/** How many characters of a typed-out bubble are visible now (all, if it isn't typing); -1 before it starts. */
export function revealed(b: Bubble, total: number, now: number): number {
  if (b.since === undefined) return total;
  if (now < b.since) return -1;
  const ms = typeMsOf(b, total);
  return Math.floor(total * Math.min(1, (now - b.since) / ms));
}

/** A typing bubble widens in steps of this many letters. */
const GROW_STEP = 6;

/** Letters typed before a bubble appears: about a word, so it never opens as an empty box. */
const FIRST_WORD = 4;

/**
 * Whether a bubble has anything to draw: no box before its first word is typed (an empty box with
 * only a caret reads as a glitch). `page` is the reply page showing (null when not paged): a paged
 * reply stays up between its later pages.
 */
export function hasTextToShow(shown: number, total: number, page: number | null): boolean {
  if (total <= 0) return false;
  if (page !== null && page > 0) return shown >= 0;
  return shown >= Math.min(total, FIRST_WORD);
}

const rowsOf = (m: Pick<Measured, 'kind' | 'title'>, rows: number): number => (m.kind === 'think' ? 1 : rows + (m.title ? 1 : 0));
const heightOf = (rowCount: number, lineH: number, u: number, icon: number): number => Math.ceil(Math.max(icon + 6 * u, rowCount * lineH + 6 * u));
const iconPx = (dpr: number): number => 7 * Math.max(1, Math.round(dpr * 1.5));

/** What a bubble says: every word, wrapped to its kind's width (stream-safe hides free text). */
function bubbleLines(b: Bubble, safe: boolean): string[] {
  if (b.kind === 'think') return [b.text];
  const hidden = safe && (b.kind === 'speak' || b.kind === 'note' || b.kind === 'reply' || b.kind === 'thought');
  const text = hidden ? '…' : safe && b.kind === 'ask' ? 'needs you' : safe && b.kind === 'tag' ? '…' : b.text;
  return wrapFull(text, SIZES[b.kind].max);
}

/** Text and size of a bubble with all its text, or null when there is nothing to show yet (typing has not started). */
export function measureBubble(ctx: CanvasRenderingContext2D, b: Bubble, now: number, safe: boolean, dpr: number): Measured | null {
  const shape = SIZES[b.kind];
  const lines = bubbleLines(b, safe);
  const total = lines.reduce((n, l) => n + l.length, 0);
  const shown = revealed(b, total, now);
  if (b.kind !== 'think' && !hasTextToShow(shown, total, null)) return null;
  const title = safe ? '' : (b.title ?? (b.kind === 'reply' ? 'REPLY' : ''));
  const u = unitOf(dpr);
  ctx.font = font(dpr, shape.size, b.kind === 'ask' ? 700 : 400);
  const lineH = Math.round(shape.size * 1.35 * dpr);
  // A typed bubble grows with its text (PPL-06).
  const extent = typedExtent(lines, shown, GROW_STEP);
  const textW = b.kind === 'think' ? 9 * u + thinkWidth(ctx, b.text, dpr) : Math.max(0, ...extent.chars.map((n, i) => ctx.measureText(lines[i]!.slice(0, n)).width));
  ctx.font = font(dpr, 9, 700);
  const titleW = title ? ctx.measureText(title).width : 0;
  const icon = iconPx(dpr);
  const w = Math.ceil(9 * u + icon + Math.max(textW, titleW));
  const m = { kind: b.kind, title };
  return { ...m, lines, shown: b.kind === 'think' ? 0 : shown, w, h: heightOf(rowsOf(m, extent.rows), lineH, u, icon), unit: u, lineH, size: shape.size, rows: extent.rows, typedAt: typedAt(b, total), scrolls: false };
}

const typedAt = (b: Bubble, total: number): number => (b.since === undefined ? 0 : b.since + typeMsOf(b, total));

/** The same bubble with room for only `rows` text rows: its text scrolls slowly through them. */
export function windowed(m: Measured, rows: number, dpr: number): Measured {
  return { ...m, rows, scrolls: true, h: heightOf(rowsOf(m, rows), m.lineH, m.unit, iconPx(dpr)) };
}

/** Text rows a bubble would need in full (typed so far), and how many fit in `height` px. */
export function rowsFitting(m: Measured, height: number): number {
  return Math.max(0, Math.floor((height - 6 * m.unit) / m.lineH) - (m.title ? 1 : 0));
}

/** The frame: ink with clipped corners, paper inset by one unit, a shadow one unit down-right. */
export function drawFrame(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, u: number, border: string): void {
  ctx.fillStyle = SHADOW;
  ctx.fillRect(x + u, y + h, w - u, u);
  ctx.fillRect(x + w, y + u, u, h - u);
  ctx.fillStyle = border;
  ctx.fillRect(x + u, y, w - 2 * u, h);
  ctx.fillRect(x, y + u, w, h - 2 * u);
  ctx.fillStyle = PAPER;
  ctx.fillRect(x + u, y + u, w - 2 * u, h - 2 * u);
}

/** A stepped pixel tail from the bubble's bottom edge down toward the head at screen x. */
function drawTail(ctx: CanvasRenderingContext2D, x: number, bottom: number, u: number, border: string): void {
  const cx = Math.round(x);
  ctx.fillStyle = border;
  ctx.fillRect(cx - 3 * u, bottom - u, 6 * u, 2 * u);
  ctx.fillRect(cx - 2 * u, bottom + u, 4 * u, u);
  ctx.fillRect(cx - u, bottom + 2 * u, 2 * u, u);
  ctx.fillStyle = PAPER;
  ctx.fillRect(cx - 2 * u, bottom - u, 4 * u, u);
  ctx.fillRect(cx - u, bottom, 2 * u, u);
}

export function drawIcon(ctx: CanvasRenderingContext2D, kind: BubbleKind, x: number, y: number, px: number): void {
  ctx.fillStyle = KIND[kind].icon;
  ICONS[kind].split(' ').forEach((row, ry) => [...row].forEach((bit, rx) => bit === '1' && ctx.fillRect(x + rx * px, y + ry * px, px, px)));
}

export interface PaintAt {
  readonly x: number;
  readonly y: number;
  readonly headX: number;
  readonly headY: number;
  readonly lifted: boolean;
}

export function paintBubble(ctx: CanvasRenderingContext2D, m: Measured, at: PaintAt, now: number, dpr: number): void {
  const { unit: u } = m;
  const border = m.kind === 'ask' ? NEEDS_YOU : INK;
  drawFrame(ctx, at.x, at.y, m.w, m.h, u, border);
  if (m.kind === 'ask') drawFrameInner(ctx, at.x, at.y, m.w, m.h, u);
  if (!at.lifted) drawTail(ctx, Math.min(Math.max(at.headX, at.x + 4 * u), at.x + m.w - 4 * u), at.y + m.h, u, border);
  const px = Math.max(1, Math.round(dpr * 1.5));
  const pad = 3 * u;
  drawIcon(ctx, m.kind, at.x + pad, at.y + pad, px);
  const tx = at.x + pad + 7 * px + pad;
  if (m.kind === 'think') return drawThinkDots(ctx, tx, at.y + m.h / 2, u, now, m.lines[0] ?? '', dpr);
  paintText(ctx, m, tx, at.y + pad, now, dpr);
}

/** A second ink line inside the amber frame, so "needs you" reads even on a light floor. */
function drawFrameInner(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, u: number): void {
  ctx.fillStyle = INK;
  ctx.fillRect(x + u, y + u, w - 2 * u, Math.max(1, u / 2));
  ctx.fillRect(x + u, y + h - u - Math.max(1, u / 2), w - 2 * u, Math.max(1, u / 2));
}

/** The dotted line from a lifted bubble down to its speaker. Draw every leader before any bubble, so none crosses another bubble's text. */
export function drawLeader(ctx: CanvasRenderingContext2D, at: PaintAt, m: Measured): void {
  if (!at.lifted) return;
  const u = m.unit;
  const fromX = Math.round(Math.min(Math.max(at.headX, at.x + 2 * u), at.x + m.w - 2 * u));
  const fromY = at.y + m.h;
  const steps = Math.max(1, Math.round(Math.abs(at.headY - fromY) / u));
  const w = Math.max(1, u / 2);
  for (let i = 0; i < steps; i += 2) {
    const t = i / steps;
    const x = Math.round(fromX + (at.headX - fromX) * t);
    const y = Math.round(fromY + (at.headY - 4 * u - fromY) * t);
    // A cream rim, so the dotted line reads on the night sky and dark lawn as well as on the floor.
    ctx.fillStyle = 'rgba(244,239,225,0.85)';
    ctx.fillRect(x - 1, y - 1, w + 2, u + 2);
    ctx.fillStyle = 'rgba(28,26,38,0.85)';
    ctx.fillRect(x, y, w, u);
  }
}

function paintText(ctx: CanvasRenderingContext2D, m: Measured, x: number, y: number, now: number, dpr: number): void {
  ctx.textBaseline = 'top';
  let top = y;
  if (m.title) {
    ctx.font = font(dpr, 9, 700);
    ctx.fillStyle = KIND[m.kind].title;
    ctx.fillText(m.title, x, top);
    top += m.lineH;
  }
  ctx.font = font(dpr, m.size, m.kind === 'ask' ? 700 : 400);
  ctx.fillStyle = INK;
  const { typed, caret } = typedLines(m.lines, m.shown);
  const first = m.scrolls ? scrollTop(m.lines.length, m.rows, now - m.typedAt, caret?.row ?? null) : 0;
  if (m.scrolls) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - dpr, top, ctx.canvas.width, m.rows * m.lineH);
    ctx.clip();
  }
  const from = Math.floor(first);
  const shift = top - first * m.lineH;
  for (let i = from; i < Math.min(m.lines.length, from + m.rows + 1); i++) ctx.fillText(typed[i]!, x, shift + i * m.lineH);
  if (caret && Math.floor(now / 260) % 2 === 0) ctx.fillRect(x + ctx.measureText(typed[caret.row]!).width + dpr, shift + caret.row * m.lineH + dpr, Math.max(2, 2 * dpr), m.lineH - 3 * dpr);
  if (m.scrolls) {
    ctx.restore();
    drawScrollBar(ctx, m, first, top, x, dpr);
  }
}

/** Each line as typed so far, and the row the caret is on (null once all is typed). */
function typedLines(lines: readonly string[], shown: number): { typed: string[]; caret: { row: number } | null } {
  let left = shown;
  let caret: { row: number } | null = null;
  const typed = lines.map((l, row) => {
    const part = l.slice(0, Math.max(0, left));
    left -= l.length;
    if (part.length < l.length && !caret) caret = { row };
    return part;
  });
  return { typed, caret };
}

/** A thin track down the bubble's right edge with a thumb for the part in view, so a scrolling bubble reads as "more text". */
function drawScrollBar(ctx: CanvasRenderingContext2D, m: Measured, first: number, top: number, x: number, dpr: number): void {
  const right = x - 3 * m.unit - 7 * Math.max(1, Math.round(dpr * 1.5)) - 3 * m.unit + m.w - 2 * m.unit;
  const trackH = m.rows * m.lineH;
  const thumbH = Math.max(m.unit * 2, Math.round((trackH * m.rows) / m.lines.length));
  const thumbY = Math.round(top + ((trackH - thumbH) * first) / Math.max(1, m.lines.length - m.rows));
  const bw = Math.max(1, Math.round(m.unit / 2));
  ctx.fillStyle = MUTED;
  ctx.fillRect(right, top, bw, trackH);
  ctx.fillStyle = INK;
  ctx.fillRect(right - bw / 2, thumbY, bw * 2, thumbH);
}

/** Three dots lighting in turn, and the time spent thinking after them, never over other text. */
function drawThinkDots(ctx: CanvasRenderingContext2D, x: number, midY: number, u: number, now: number, timer: string, dpr: number): void {
  const lit = Math.floor(now / 300) % 4;
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < lit ? STATUS_COLOURS.thinking : MUTED;
    ctx.fillRect(Math.round(x + i * 3 * u), Math.round(midY - u), 2 * u, 2 * u);
  }
  if (!timer) return;
  ctx.font = font(dpr, 9, 700);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5a4ac0';
  ctx.fillText(timer, x + 11 * u, midY);
}

/** Size of the think pill with its timer, for the layout. */
export function thinkWidth(ctx: CanvasRenderingContext2D, timer: string, dpr: number): number {
  ctx.font = font(dpr, 9, 700);
  return timer ? ctx.measureText(timer).width + 2 * unitOf(dpr) : 0;
}
