import { pageAt, paginate, REPLY_LINES, REPLY_WIDTH } from '../core/text';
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

const SIZES: Readonly<Record<BubbleKind, { max: number; lines: number; size: number }>> = {
  thought: { max: 34, lines: 4, size: 13 },
  tag: { max: 30, lines: 1, size: 12.5 },
  speak: { max: 30, lines: 3, size: 13.5 },
  ask: { max: 28, lines: 3, size: 13.5 },
  note: { max: 34, lines: 4, size: 13.5 },
  reply: { max: REPLY_WIDTH, lines: REPLY_LINES, size: 13.5 },
  think: { max: 10, lines: 1, size: 12 },
  zzz: { max: 4, lines: 1, size: 12 },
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
}

export const unitOf = (dpr: number): number => Math.max(2, Math.round(2 * dpr));
const font = (dpr: number, size: number, weight = 400): string => `${weight} ${Math.round(size * dpr)}px ${MONO}`;

/** Greedy wrap at `max` characters, every line (uncut). */
function greedy(words: readonly string[], max: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > max && cur) {
      out.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

/**
 * Wrap to at most `lines` lines of `max` characters, balanced (UI-25): the narrowest width that
 * needs no more lines than `max` does, so no word is left alone on the last line. Text that does not
 * fit is cut with an ellipsis.
 */
export function wrap(text: string, max: number, lines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const full = greedy(words, max);
  if (full.length <= lines && full.every((l) => l.length <= max)) {
    const longest = Math.max(0, ...words.map((w) => w.length));
    for (let w = Math.max(longest, Math.ceil(text.length / full.length)); w < max; w++) {
      const tried = greedy(words, w);
      if (tried.length === full.length) return tried;
    }
    return full;
  }
  return cut(text, max, lines);
}

function cut(text: string, max: number, lines: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > max && cur) {
      out.push(cur);
      cur = w;
    } else cur = next;
    if (out.length === lines) break;
  }
  if (out.length < lines && cur) out.push(cur);
  if (out.join(' ').length < text.trim().length - 1 && out.length > 0) out[out.length - 1] = `${out[out.length - 1]!.slice(0, max - 1)}…`;
  return out.map((l) => (l.length > max ? `${l.slice(0, max - 1)}…` : l));
}

/** How many characters of a typed-out bubble are visible now (all, if it isn't typing); -1 before it starts. */
export function revealed(b: Bubble, total: number, now: number): number {
  if (b.since === undefined) return total;
  if (now < b.since) return -1;
  const ms = Math.max(1, b.typeMs ?? total * 28);
  return Math.floor(total * Math.min(1, (now - b.since) / ms));
}

function replyPage(b: Bubble, now: number): { lines: string[]; shown: number; title: string; index: number } {
  const pages = paginate(b.text, REPLY_WIDTH, REPLY_LINES);
  if (pages.length === 0) return { lines: [], shown: 0, title: b.title ?? '', index: 0 };
  const { index, into } = pageAt(pages, now - (b.since ?? now));
  const page = pages[index]!;
  const lines = [...page, ...Array<string>(pages.length > 1 ? REPLY_LINES - page.length : 0).fill('')];
  const title = pages.length > 1 ? `${b.title ?? 'REPLY'} · ${index + 1}/${pages.length}` : (b.title ?? 'REPLY');
  return { lines, shown: Math.floor(into / 22), title, index };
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

/** Text and size of a bubble, or null when there is nothing to show yet (typing has not started). */
export function measureBubble(ctx: CanvasRenderingContext2D, b: Bubble, now: number, safe: boolean, dpr: number): Measured | null {
  const hidden = safe && (b.kind === 'speak' || b.kind === 'note' || b.kind === 'reply' || b.kind === 'thought');
  const shape = SIZES[b.kind];
  const text = hidden ? '…' : safe && b.kind === 'ask' ? 'needs you' : safe && b.kind === 'tag' ? '…' : b.text;
  const paged = !hidden && b.kind === 'reply' ? replyPage(b, now) : null;
  const lines = b.kind === 'think' ? [b.text] : paged ? paged.lines : wrap(text, shape.max, shape.lines);
  const total = lines.reduce((n, l) => n + l.length, 0);
  const shown = paged ? paged.shown : revealed(b, total, now);
  if (b.kind !== 'think' && !hasTextToShow(shown, total, paged ? paged.index : null)) return null;
  const title = safe ? '' : (paged?.title ?? b.title ?? '');
  const u = unitOf(dpr);
  ctx.font = font(dpr, shape.size, b.kind === 'ask' ? 700 : 400);
  const lineH = Math.round(shape.size * 1.35 * dpr);
  // A typed bubble grows with its text (PPL-06); a paged reply keeps its page size so pages don't jump.
  const extent = paged ? { rows: lines.length, chars: lines.map((l) => l.length) } : typedExtent(lines, shown, GROW_STEP);
  const textW = b.kind === 'think' ? 9 * u + thinkWidth(ctx, b.text, dpr) : Math.max(0, ...extent.chars.map((n, i) => ctx.measureText(lines[i]!.slice(0, n)).width));
  ctx.font = font(dpr, 9, 700);
  const titleW = title ? ctx.measureText(title).width : 0;
  const icon = 7 * Math.max(1, Math.round(dpr * 1.5));
  const pad = 3 * u;
  const w = Math.ceil(pad + icon + pad + Math.max(textW, titleW) + pad);
  const rows = b.kind === 'think' ? 1 : extent.rows + (title ? 1 : 0);
  const h = Math.ceil(Math.max(icon + 2 * pad, rows * lineH + 2 * pad));
  return { kind: b.kind, title, lines, shown: b.kind === 'think' ? 0 : shown, w, h, unit: u, lineH, size: shape.size };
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
  ctx.fillStyle = 'rgba(28,26,38,0.7)';
  for (let i = 0; i < steps; i += 2) {
    const t = i / steps;
    ctx.fillRect(Math.round(fromX + (at.headX - fromX) * t), Math.round(fromY + (at.headY - 4 * u - fromY) * t), Math.max(1, u / 2), u);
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
  let left = m.shown;
  let caret: [number, number] | null = null;
  m.lines.forEach((l, i) => {
    const shown = l.slice(0, Math.max(0, left));
    left -= l.length;
    const ty = top + i * m.lineH;
    ctx.fillText(shown, x, ty);
    if (shown.length < l.length && !caret) caret = [x + ctx.measureText(shown).width, ty];
  });
  if (caret && Math.floor(now / 260) % 2 === 0) ctx.fillRect(caret[0] + dpr, caret[1] + dpr, Math.max(2, 2 * dpr), m.lineH - 3 * dpr);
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
