import { DESKS } from '../core/building';
import { TILE } from '../core/office';
import type { Bubble, Card, Character, Effect } from './character';
import { STATUS_COLOURS } from './status-tone';
import { displaySwatch } from './swatch';
import { figureHeadLift } from './people/pack-draw';

/** Crisp, screen-resolution layer over the pixel world: code cards and sparks (bubbles, tags and beacons are in scene-overlay.ts). */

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
  add: '#7ee2a0',
  // Removed lines are normal work: lilac, so red stays for failures only.
  del: '#c9a8f0',
  ctx: '#a9b4c8',
  term: '#8ff0b0',
  cardBg: 'rgba(18,16,28,0.94)',
};

/** Screen position of a ground point (x, y), raised `lift` world pixels straight up. */
export const toScreen = (v: View, x: number, y: number, lift = 0): [number, number] => {
  const [px, py] = v.project ? v.project(x, y) : [x, y];
  return [v.ox + px * v.scale, v.oy + (py - lift) * v.scale];
};
const font = (v: View, size: number, weight = 400): string => `${weight} ${Math.round(size * v.dpr)}px ${MONO}`;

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
  return toScreen(v, ch.x, ch.y, figureHeadLift(ch.seated ? HEAD_LIFT.seated : HEAD_LIFT.standing));
}

/** Below this many screen pixels per world pixel, people are small and full bubbles would bury them. */
export const COMPACT_BELOW = 2;
const ALWAYS_FULL = new Set<Bubble['kind']>(['ask', 'zzz', 'think']);

/** Zoomed out, ordinary bubbles shrink to a dot; "needs you" and whoever you point at stay readable. */
export function bubbleMode(cssScale: number, kind: Bubble['kind'], focused: boolean): 'full' | 'dot' {
  return cssScale >= COMPACT_BELOW || focused || ALWAYS_FULL.has(kind) ? 'full' : 'dot';
}

/** Just above someone's desk monitor on screen (where their code card hangs), or null without a desk. */
export function deskAnchor(v: View, ch: Character): [number, number] | null {
  if (ch.desk === null) return null;
  const desk = DESKS[ch.desk]!;
  return toScreen(v, desk.seat.x * TILE + 8, desk.rect.y * TILE, 12);
}

function cardAnchor(v: View, ch: Character, card: Card): [number, number] {
  if (card.kind === 'term') return toScreen(v, 2 * TILE + 6, 10 * TILE);
  if (ch.desk === null) return headAnchor(v, ch);
  const desk = DESKS[ch.desk]!;
  return toScreen(v, desk.seat.x * TILE + 8, desk.rect.y * TILE, 12);
}

/** A screen rectangle: x, y, width, height. */
export interface CardBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** A stepped tail in the card's border colour from its bottom edge down toward the desk it belongs to. */
function cardTail(ctx: CanvasRenderingContext2D, x: number, bottom: number, d: number, colour: string): void {
  const u = Math.max(1, Math.round(2 * d));
  ctx.fillStyle = colour;
  ctx.fillRect(Math.round(x - 2 * u), bottom, 4 * u, u);
  ctx.fillRect(Math.round(x - u), bottom + u, 2 * u, u);
}

/** Draw someone's code or terminal card; returns its box, so tags and bubbles keep clear of it. */
export function drawCard(ctx: CanvasRenderingContext2D, v: View, ch: Character, card: Card, now: number, safe: boolean): CardBox {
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

  const border = card.failed ? STATUS_COLOURS.error : displaySwatch(ch.palette.shirt);
  panel(ctx, x, y, width, h, C.cardBg, border, Math.round(2 * d));
  if (card.kind !== 'term') cardTail(ctx, Math.min(Math.max(ax, x + 8 * d), x + width - 8 * d), y + h + Math.round(2 * d), d, border);
  ctx.textBaseline = 'top';
  ctx.font = font(v, 10, 700);
  ctx.fillStyle = displaySwatch(ch.palette.shirt);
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
  const b = Math.round(2 * d);
  return { x: x - b, y: y - b, w: width + 2 * b, h: h + 2 * b + 2 * b };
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
    // Reserved status colours: green for a pass, red for failures and errors; amber stays for "needs you".
    const color = { pass: STATUS_COLOURS.working, fail: STATUS_COLOURS.error, error: STATUS_COLOURS.error, interrupt: '#c9c3d6', denied: '#c9c3d6', ship: '#7fb3ff', recover: '#ffe9a8', startle: '#ffffff' }[e.kind];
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
