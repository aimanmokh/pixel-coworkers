import { DESKS } from '../core/building';
import { TILE } from '../core/office';
import type { BubbleLayout } from '../core/layout';
import type { ContextReading } from '../core/progress';
import { pageAt, paginate, REPLY_LINES, REPLY_WIDTH } from '../core/text';
import type { Bubble, Card, Character, Effect } from './character';

/** Crisp, screen-resolution layer over the pixel world: words, cards and sparks. */

export interface View {
  /** Maps top-down world pixels to the drawn canvas (isometric view); identity when absent. */
  readonly project?: (x: number, y: number) => readonly [number, number];
  readonly scale: number;
  readonly ox: number;
  readonly oy: number;
  readonly dpr: number;
  readonly width: number;
  readonly height: number;
}

const MONO = '"Cascadia Mono", "JetBrains Mono", Consolas, ui-monospace, monospace';
const INK = '#1b1622';
const C = {
  paper: '#fffdf6',
  note: '#fff1b8',
  ask: '#ffb547',
  tagBg: 'rgba(27,22,34,0.86)',
  tagText: '#f4efe1',
  add: '#7ee2a0',
  del: '#ff8a8a',
  ctx: '#a9b4c8',
  term: '#8ff0b0',
  cardBg: 'rgba(18,16,28,0.94)',
};

/** Screen position of a ground point (x, y), raised `lift` world pixels straight up. */
const toScreen = (v: View, x: number, y: number, lift = 0): [number, number] => {
  const [px, py] = v.project ? v.project(x, y) : [x, y];
  return [v.ox + px * v.scale, v.oy + (py - lift) * v.scale];
};
const font = (v: View, size: number, weight = 400): string => `${weight} ${Math.round(size * v.dpr)}px ${MONO}`;

function wrap(text: string, max: number, lines: number): string[] {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > max && cur) {
      out.push(cur);
      cur = w;
    } else cur = next;
    if (out.length === lines) break;
  }
  if (out.length < lines && cur) out.push(cur);
  const truncated = out.join(' ').length < text.length - 1;
  if (truncated && out.length > 0) out[out.length - 1] = `${out[out.length - 1]!.slice(0, max - 1)}…`;
  return out.map((l) => (l.length > max ? `${l.slice(0, max - 1)}…` : l));
}

function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, border: string, b: number): void {
  ctx.fillStyle = border;
  ctx.fillRect(x - b, y, w + 2 * b, h);
  ctx.fillRect(x, y - b, w, h + 2 * b);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

/** Anything with a head to put a bubble over: a coworker, or the boss at their desk. */
export type Anchor = Pick<Character, 'x' | 'y' | 'seated'>;

/** Just above the head: chibi people are 28 px tall with hair, seated as tall (docs/CHIBI.md). */
const HEAD_LIFT = { standing: 30, seated: 30 } as const;
/** Effects (sweat, "!", confetti) float about this high above the feet. */
const EFFECT_LIFT = 31;

function headAnchor(v: View, ch: Anchor): [number, number] {
  return toScreen(v, ch.x, ch.y, ch.seated ? HEAD_LIFT.seated : HEAD_LIFT.standing);
}

interface BubbleShape {
  readonly max: number;
  readonly lines: number;
  readonly size: number;
}

const LAYOUT: Readonly<Record<'speak' | 'note' | 'ask' | 'tag' | 'reply' | 'thought', BubbleShape>> = {
  thought: { max: 34, lines: 4, size: 11 },
  tag: { max: 30, lines: 1, size: 10.5 },
  speak: { max: 30, lines: 3, size: 11.5 },
  ask: { max: 28, lines: 3, size: 11.5 },
  note: { max: 34, lines: 4, size: 11.5 },
  reply: { max: REPLY_WIDTH, lines: REPLY_LINES, size: 11.5 },
};

const HEADER_INK: Readonly<Record<string, string>> = { note: '#8a6d1f', reply: '#3f6fb8', thought: '#7a62b8' };

/**
 * A long reply is presented page by page: each page is typed out, then left
 * up long enough to read (the Director holds the presenter for the same time).
 */
function replyPage(b: Bubble, now: number): { lines: string[]; shown: number; title: string } {
  const pages = paginate(b.text, REPLY_WIDTH, REPLY_LINES);
  if (pages.length === 0) return { lines: [], shown: 0, title: b.title ?? '' };
  const { index, into } = pageAt(pages, now - (b.since ?? now));
  const page = pages[index]!;
  const lines = [...page, ...Array<string>(pages.length > 1 ? REPLY_LINES - page.length : 0).fill('')];
  const title = pages.length > 1 ? `${b.title ?? 'REPLY'} · ${index + 1}/${pages.length}` : (b.title ?? 'REPLY');
  return { lines, shown: Math.floor(into / 22), title };
}

/** How many characters of a typed-out bubble are visible right now (all, if it isn't typing). */
function revealed(b: Bubble, total: number, now: number): number {
  if (b.since === undefined) return total;
  const ms = Math.max(1, b.typeMs ?? total * 28);
  return Math.floor(total * Math.min(1, Math.max(0, (now - b.since) / ms)));
}

/** Below this many screen pixels per world pixel, people are small and full bubbles would bury them. */
export const COMPACT_BELOW = 2;
const ALWAYS_FULL = new Set<Bubble['kind']>(['ask', 'zzz', 'think']);

/** Zoomed out, ordinary bubbles shrink to a dot; "needs you" and whoever you point at stay readable. */
export function bubbleMode(cssScale: number, kind: Bubble['kind'], focused: boolean): 'full' | 'dot' {
  return cssScale >= COMPACT_BELOW || focused || ALWAYS_FULL.has(kind) ? 'full' : 'dot';
}

/** A small "…" chip above the head in the bubble's colour: something is being said, point at them to read it. */
export function drawBubbleDot(ctx: CanvasRenderingContext2D, v: View, ch: Anchor, kind: Bubble['kind']): void {
  const [hx, hy] = headAnchor(v, ch);
  const d = v.dpr;
  const w = Math.round(14 * d);
  const h = Math.round(8 * d);
  const x = Math.round(hx - w / 2);
  const y = Math.round(hy - h - 6 * d);
  const fill = kind === 'note' ? C.note : kind === 'tag' ? C.tagBg : kind === 'thought' ? '#efeafb' : C.paper;
  panel(ctx, x, y, w, h, fill, INK, Math.max(1, Math.round(d)));
  ctx.fillStyle = kind === 'tag' ? C.tagText : INK;
  for (let i = 0; i < 3; i++) ctx.fillRect(x + Math.round((3 + i * 3) * d), y + Math.round(3.5 * d), Math.max(1, Math.round(d)), Math.max(1, Math.round(d)));
}

/** Bubbles that must always show; the rest give way when the room is crowded. */
const MUST_SHOW = new Set<Bubble['kind']>(['ask', 'reply', 'note']);

export function drawBubble(
  ctx: CanvasRenderingContext2D,
  v: View,
  ch: Anchor,
  b: Bubble,
  now: number,
  safe: boolean,
  layout?: BubbleLayout,
): void {
  const [hx, hy] = headAnchor(v, ch);
  const d = v.dpr;
  if (b.kind === 'zzz') return drawZzz(ctx, v, hx, hy, now);
  if (b.kind === 'think') return drawThink(ctx, v, hx, hy, now, b.text, layout);

  const shape = LAYOUT[b.kind];
  const hidden = safe && (b.kind === 'speak' || b.kind === 'note' || b.kind === 'reply' || b.kind === 'thought');
  // Stream-safe: tool labels (commands, searches, task names), questions and titles stay off screen too.
  if (safe) b = { ...b, title: undefined, text: b.kind === 'ask' ? 'needs you' : b.kind === 'tag' ? '…' : b.text };
  const paged = !hidden && b.kind === 'reply' ? replyPage(b, now) : null;
  const lines = paged ? paged.lines : wrap(hidden ? '…' : b.text, shape.max, shape.lines);
  if (lines.length === 0) return;
  const clipped = false;
  if (paged) b = { ...b, title: paged.title };
  const size = shape.size;
  ctx.font = font(v, size, b.kind === 'ask' ? 700 : 400);
  const lh = Math.round(size * 1.35 * d);
  const pad = Math.round(6 * d);
  const header = b.title ? lh : 0;
  const footer = clipped ? lh : 0;
  const fullW = Math.max(...lines.map((l) => ctx.measureText(l).width), b.title ? ctx.measureText(b.title).width : 0);
  const w = fullW + pad * 2;
  const h = lines.length * lh + pad * 2 + header + footer;
  const pulse = b.kind === 'ask' ? Math.round(Math.sin(now / 160) * 2 * d) : 0;
  const wantX = Math.round(Math.min(Math.max(hx - w / 2, 4 * d), v.width - w - 4 * d));
  const wantY = Math.round(Math.max(4 * d, hy - h - 10 * d - pulse));
  const spot = layout ? layout.place({ x: wantX - 3 * d, y: wantY - 3 * d, w: w + 6 * d, h: h + 6 * d }, 0, MUST_SHOW.has(b.kind)) : { x: wantX - 3 * d, y: wantY - 3 * d };
  if (!spot) return;
  const x = spot.x + 3 * d;
  const y = spot.y + 3 * d;
  const lifted = y < wantY - 2 * d;
  if (lifted) {
    ctx.strokeStyle = 'rgba(27,22,34,0.75)';
    ctx.lineWidth = Math.max(1, d);
    ctx.beginPath();
    ctx.moveTo(Math.min(Math.max(hx, x + 4 * d), x + w - 4 * d), y + h + 2 * d);
    ctx.lineTo(hx, hy - 6 * d);
    ctx.stroke();
  }

  const fill = b.kind === 'note' ? C.note : b.kind === 'ask' ? C.ask : b.kind === 'tag' ? C.tagBg : b.kind === 'thought' ? '#efeafb' : C.paper;
  panel(ctx, x, y, w, h, fill, INK, Math.round(2 * d));
  if (!lifted && y + h < hy) {
    ctx.fillStyle = fill;
    ctx.fillRect(hx - 3 * d, y + h, 6 * d, 4 * d);
    ctx.fillStyle = INK;
    ctx.fillRect(hx - 5 * d, y + h, 2 * d, 4 * d);
    ctx.fillRect(hx + 3 * d, y + h, 2 * d, 4 * d);
    ctx.fillRect(hx - 3 * d, y + h + 4 * d, 6 * d, 2 * d);
  }

  ctx.textBaseline = 'top';
  if (b.title) {
    ctx.font = font(v, 9, 700);
    ctx.fillStyle = HEADER_INK[b.kind] ?? '#6f6a7d';
    ctx.fillText(b.title, x + pad, y + pad);
  }
  ctx.font = font(v, size, b.kind === 'ask' ? 700 : 400);
  ctx.fillStyle = b.kind === 'tag' ? C.tagText : INK;
  const total = lines.reduce((n, l) => n + l.length, 0);
  let left = paged ? paged.shown : revealed(b, total, now);
  const cursor = { x: 0, y: 0, on: false };
  lines.forEach((l, i) => {
    const shown = l.slice(0, Math.max(0, left));
    left -= l.length;
    const ty = y + pad + header + i * lh;
    ctx.fillText(shown, x + pad, ty);
    if (shown.length < l.length && !cursor.on) Object.assign(cursor, { x: x + pad + ctx.measureText(shown).width, y: ty, on: true });
  });
  if (cursor.on && Math.floor(now / 260) % 2 === 0) {
    ctx.fillRect(cursor.x + d, cursor.y + d, Math.max(2, 2 * d), lh - 3 * d);
  }
  if (footer && left >= 0) {
    ctx.font = font(v, 9, 700);
    ctx.fillStyle = '#8a8496';
    ctx.fillText('CLICK TO READ THE FULL REPLY', x + pad, y + pad + header + lines.length * lh + 2 * d);
  }
}

function drawThink(ctx: CanvasRenderingContext2D, v: View, hx: number, hy: number, now: number, timer = '', layout?: BubbleLayout): void {
  const d = v.dpr;
  const w = 34 * d;
  const h = 16 * d;
  const x = hx + 2 * d;
  const y = hy - h - 14 * d;
  if (layout && !layout.place({ x, y, w: w + 26 * d, h }, 0, false)) return;
  panel(ctx, x, y, w, h, C.paper, INK, 2 * d);
  ctx.fillStyle = C.paper;
  ctx.fillRect(hx, hy - 10 * d, 4 * d, 4 * d);
  ctx.fillRect(hx - 3 * d, hy - 5 * d, 2 * d, 2 * d);
  const lit = Math.floor(now / 300) % 4;
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < lit ? INK : '#c9c3d6';
    ctx.fillRect(x + 7 * d + i * 8 * d, y + 7 * d, 3 * d, 3 * d);
  }
  if (timer) {
    ctx.font = font(v, 9, 700);
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#c9c3d6';
    ctx.fillText(timer, x + w + 4 * d, y + 4 * d);
  }
}

function drawZzz(ctx: CanvasRenderingContext2D, v: View, hx: number, hy: number, now: number): void {
  ctx.textBaseline = 'alphabetic';
  for (let i = 0; i < 3; i++) {
    const t = ((now / 1400 + i / 3) % 1 + 1) % 1;
    ctx.globalAlpha = 1 - t;
    ctx.font = font(v, 9 + i * 3, 700);
    ctx.fillStyle = '#d8d2ff';
    ctx.fillText('z', hx + (6 + t * 14) * v.dpr, hy - t * 26 * v.dpr);
  }
  ctx.globalAlpha = 1;
}

function cardAnchor(v: View, ch: Character, card: Card): [number, number] {
  if (card.kind === 'term') return toScreen(v, 2 * TILE + 6, 10 * TILE);
  if (ch.desk === null) return headAnchor(v, ch);
  const desk = DESKS[ch.desk]!;
  return toScreen(v, desk.seat.x * TILE + 8, desk.rect.y * TILE, 12);
}

export function drawCard(ctx: CanvasRenderingContext2D, v: View, ch: Character, card: Card, now: number, safe: boolean): void {
  const d = v.dpr;
  const lh = Math.round(13 * d);
  const pad = Math.round(7 * d);
  const width = Math.round(250 * d);
  const body =
    card.kind === 'code'
      ? card.lines.slice(0, 7).map((l) => ({ text: `${l.sign} ${l.text}`, color: l.sign === '+' ? C.add : l.sign === '-' ? C.del : C.ctx }))
      : [{ text: card.title, color: '#ffffff' }, ...card.output.slice(-4).map((t) => ({ text: t, color: card.failed ? C.del : C.term }))];
  const rows = body.length > 0 ? body : [{ text: card.kind === 'code' ? '(writing…)' : '', color: C.ctx }];
  const h = pad * 2 + lh + rows.length * lh;
  const [ax, ay] = cardAnchor(v, ch, card);
  const x = Math.round(card.kind === 'term' ? ax : Math.min(Math.max(ax - width / 2, 4 * d), v.width - width - 4 * d));
  const y = Math.round(card.kind === 'term' ? ay - h / 2 : ay - h - 4 * d);

  panel(ctx, x, y, width, h, C.cardBg, card.failed ? '#ff6b6b' : ch.palette.shirt, Math.round(2 * d));
  ctx.textBaseline = 'top';
  ctx.font = font(v, 10, 700);
  ctx.fillStyle = ch.palette.shirt;
  const title = card.kind === 'code' ? `EDIT  ${safe ? greek(card.title) : card.title}` : 'TERMINAL';
  ctx.fillText(title.length > 34 ? `${title.slice(0, 33)}…` : title, x + pad, y + pad);
  ctx.font = font(v, 10.5);
  const maxChars = Math.floor((width - pad * 2) / ctx.measureText('m').width);
  rows.forEach((r, i) => {
    ctx.fillStyle = r.color;
    const text = safe ? greek(r.text) : r.text;
    ctx.fillText(text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text, x + pad, y + pad + lh + i * lh);
  });
  if (card.kind === 'term' && Math.floor(now / 500) % 2 === 0) {
    ctx.fillStyle = C.term;
    ctx.fillRect(x + pad, y + h - pad - 3 * d, 7 * d, 2 * d);
  }
}

const greek = (s: string): string => s.replace(/[^\s+\-$]/g, '▪');

/** A screen rectangle already used by a name tag: x, y, width, height. */
export type TagBox = [number, number, number, number];

/** Move a tag down past any tag it would cover, so people standing together keep readable names. */
export function clearSpot(bx: number, y: number, w: number, h: number, taken: TagBox[]): number {
  let top = y;
  for (let tries = 0; tries < 8; tries++) {
    const hit = taken.find(([tx, ty, tw, th]) => bx < tx + tw && tx < bx + w && top < ty + th && ty < top + h);
    if (!hit) break;
    top = hit[1] + hit[3] + 1;
  }
  taken.push([bx, top, w, h]);
  return top;
}

export function drawLabel(ctx: CanvasRenderingContext2D, v: View, ch: Character, highlight: boolean, safe = false, context: ContextReading | null = null, taken: TagBox[] = []): void {
  const [x, feetY] = toScreen(v, ch.x, ch.y, -2);
  const d = v.dpr;
  ctx.font = font(v, 9.5, 700);
  ctx.textBaseline = 'top';
  const name = safe ? ch.firstName() : `${ch.firstName()} · ${ch.displayName()}`;
  const text = name.length > 26 ? `${name.slice(0, 25)}…` : name;
  const w = ctx.measureText(text).width + 14 * d;
  const bx = Math.round(x - w / 2);
  const y = clearSpot(bx, feetY, w, 14 * d, taken);
  ctx.globalAlpha = highlight ? 1 : 0.82;
  ctx.fillStyle = 'rgba(27,22,34,0.85)';
  ctx.fillRect(bx, y, w, 14 * d);
  ctx.fillStyle = ch.palette.shirt;
  ctx.fillRect(bx + 4 * d, y + 5 * d, 4 * d, 4 * d);
  ctx.fillStyle = '#f4efe1';
  ctx.fillText(text, bx + 11 * d, y + 2 * d);
  if (context) drawContextBar(ctx, bx, y + 12 * d, w, 2 * d, context);
  ctx.globalAlpha = 1;
}

const CONTEXT_COLOUR: Readonly<Record<ContextReading['level'], string>> = { ok: '#5fd38a', warm: '#ffb547', full: '#ff6b6b' };

/** A thin strip along the bottom of the name label: how full this agent's context window is. */
function drawContextBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: ContextReading): void {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = CONTEXT_COLOUR[c.level];
  ctx.fillRect(x, y, Math.max(h, Math.round(w * c.share)), h);
}

const EFFECT_MS = 1100;

const CONFETTI = ['#ff9b8a', '#ffd86b', '#8fe3d2', '#a9d8ff', '#d9c6ff', '#b9e88a'];

/** A burst of confetti that rises, spreads and falls over the team that just finished everything. */
function drawConfetti(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, d: number): void {
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + i;
    const speed = 18 + (i * 37) % 22;
    const px = x + Math.cos(a) * speed * t * 2.2 * d;
    const py = y - 30 * d + (-Math.abs(Math.sin(a)) * speed * 1.6 * t + 60 * t * t) * d;
    ctx.fillStyle = CONFETTI[i % CONFETTI.length]!;
    ctx.fillRect(px, py, (i % 2 ? 3 : 2) * d, (i % 2 ? 2 : 3) * d);
  }
}

export function drawEffect(ctx: CanvasRenderingContext2D, v: View, e: Effect, now: number): boolean {
  const age = now - e.born;
  if (age > EFFECT_MS) return false;
  const t = age / EFFECT_MS;
  const [x, y] = toScreen(v, e.x, e.y + 26, EFFECT_LIFT);
  const d = v.dpr;
  ctx.globalAlpha = 1 - t;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  if (e.kind === 'sweat') {
    ctx.fillStyle = '#8fd3ff';
    const fall = t * 10 * d;
    ctx.fillRect(x, y + fall, 3 * d, 4 * d);
    ctx.fillRect(x + d, y + fall - d, d, d);
  } else if (e.kind === 'confetti') {
    drawConfetti(ctx, x, y, t, d);
  } else if (e.kind === 'puff') {
    ctx.fillStyle = '#e9e4f2';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const r = (4 + t * 14) * d;
      ctx.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, 4 * d * (1 - t) + d, 4 * d * (1 - t) + d);
    }
  } else {
    const glyph = { pass: '✓', fail: '✗', error: '!', interrupt: '■', denied: '⊘', ship: '⇪', recover: '★', startle: '!' }[e.kind];
    const color = { pass: '#5fd38a', fail: '#ff6b6b', error: '#ffb547', interrupt: '#c9c3d6', denied: '#ffb547', ship: '#7fb3ff', recover: '#ffd75e', startle: '#ffffff' }[e.kind];
    const shake = e.kind === 'fail' ? Math.sin(age / 30) * 3 * d * (1 - t) : 0;
    ctx.font = font(v, 20, 800);
    ctx.fillStyle = INK;
    ctx.fillText(glyph, x + shake + 2 * d, y - t * 18 * d + 2 * d);
    ctx.fillStyle = color;
    ctx.fillText(glyph, x + shake, y - t * 18 * d);
    if (e.kind === 'pass' || e.kind === 'recover') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + t * 2;
        ctx.fillRect(x + Math.cos(a) * (10 + t * 22) * d, y + Math.sin(a) * (10 + t * 22) * d, 3 * d, 3 * d);
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  return true;
}
