import type { TodoItem } from '../core/types';
import { isoPoint } from './iso-proj';
import type { TvMode } from './meeting-life';
import type { Sketch } from './studio-life';
import { SPRITES } from './sprites/index';

/**
 * Pixel overlays that bring the boardroom and studio pieces to life: what the TV shows, open
 * laptops at taken seats, the carafe's water line, the drawing desk's sketch and lamp, and the
 * swatches on the material shelf. Each finds its spot from the piece's own sprite (its screen, its
 * board, its lamp shade), so the overlay always sits exactly on the art.
 */

type Px = readonly [x: number, y: number];

/** A pixel of a sprite region in its own frame: u across (columns), v down from the region's top edge. */
export interface RegionPx {
  readonly x: number;
  readonly y: number;
  readonly u: number;
  readonly v: number;
}

const regions = new Map<string, readonly RegionPx[]>();

/** The pixels of `keys` in a sprite frame (sprite pixel coordinates). */
export function keyPixels(rows: readonly string[], keys: string): Px[] {
  const out: Px[] = [];
  rows.forEach((row, y) => [...row].forEach((ch, x) => keys.includes(ch) && out.push([x, y])));
  return out;
}

/** A sheared region (a screen, a board) in its own frame: u from its leftmost column, v from the top of each column. */
export function regionSpace(pixels: readonly Px[]): RegionPx[] {
  if (pixels.length === 0) return [];
  const left = Math.min(...pixels.map(([x]) => x));
  const top = new Map<number, number>();
  for (const [x, y] of pixels) top.set(x, Math.min(top.get(x) ?? y, y));
  return pixels.map(([x, y]) => ({ x, y, u: x - left, v: y - top.get(x)! }));
}

function region(sprite: string, frame: number, keys: string): { px: readonly RegionPx[]; anchor: Px } {
  const s = SPRITES.get(sprite);
  if (!s) return { px: [], anchor: [0, 0] };
  const k = `${sprite}:${frame}:${keys}`;
  if (!regions.has(k)) regions.set(k, regionSpace(keyPixels(s.frames[frame] ?? [], keys)));
  return { px: regions.get(k)!, anchor: s.anchor };
}

function paint(ctx: CanvasRenderingContext2D, ax: number, ay: number, anchor: Px, pixels: readonly RegionPx[], colour: (p: RegionPx) => string | null): void {
  const ox = Math.round(ax) - anchor[0];
  const oy = Math.round(ay) - anchor[1];
  for (const p of pixels) {
    const c = colour(p);
    if (!c) continue;
    ctx.fillStyle = c;
    ctx.fillRect(ox + p.x, oy + p.y, 1, 1);
  }
}

/* ------------------------------------------------------------------ TV */

const TODO_COLOUR: Readonly<Record<TodoItem['status'], string>> = { completed: '#6fc25a', in_progress: '#f0b43c', pending: '#cfd6de' };
const SLATE = '#22324a';
const TITLE = '#a9d8ff';

/** Draw over a TV sprite's screen: the plan (one bar per item, coloured by status) or a test result. */
export function drawTvScreen(ctx: CanvasRenderingContext2D, sprite: string, ax: number, ay: number, mode: TvMode, todos: readonly TodoItem[]): void {
  if (mode === 'off' || mode === 'on') return;
  const { px, anchor } = region(sprite, 0, 'Q');
  const width = Math.max(1, ...px.map((p) => p.u));
  if (mode === 'plan') return paint(ctx, ax, ay, anchor, px, (p) => planPixel(p, width, todos));
  const pass = mode === 'pass';
  paint(ctx, ax, ay, anchor, px, (p) => (onMark(p, width, pass) ? '#ffffff' : pass ? '#3f8f55' : '#b8463c'));
}

function planPixel(p: RegionPx, width: number, todos: readonly TodoItem[]): string {
  if (p.u < 2 || p.u > width - 2) return SLATE;
  if (p.v === 2 && p.u < 9) return TITLE;
  const line = (p.v - 5) / 2;
  if (!Number.isInteger(line) || line < 0 || line >= Math.min(todos.length, 5)) return SLATE;
  const todo = todos[line]!;
  const len = Math.min(width - 4, 6 + (todo.text.length % 4) * 4);
  return p.u - 2 < len ? TODO_COLOUR[todo.status] : SLATE;
}

/** A tick for a pass, a cross for a fail, in the screen's middle. */
function onMark(p: RegionPx, width: number, pass: boolean): boolean {
  const cu = Math.round(width / 2);
  const du = p.u - cu;
  const dv = p.v - 8;
  if (pass) return (du >= -4 && du <= -1 && dv === du + 1) || (du >= -1 && du <= 4 && dv === -du);
  return Math.abs(du) <= 3 && (dv === du || dv === -du);
}

/* ------------------------------------------------------------------ boardroom table */

/** The boardroom table's top: 0.75 m (15 px) above the floor. */
const TABLE_TOP = 15;
const LID = '#4a5260';
const LID_EDGE = '#2a2233';
const SCREEN = '#cfe8ff';

/**
 * An open laptop on the table in front of a taken seat. From a back-row seat (facing down) the
 * camera sees the lid's back; from a front-row seat (facing up) it sees the lit screen.
 */
export function drawOpenLaptop(ctx: CanvasRenderingContext2D, seatX: number, tableEdgeY: number, facesCamera: boolean): void {
  const [x0, y0] = isoPoint(seatX + 0.3, tableEdgeY);
  const [x1, y1] = isoPoint(seatX + 0.7, tableEdgeY);
  const w = Math.round(x1 - x0);
  for (let i = 0; i <= w; i++) {
    const x = Math.round(x0) + i;
    const base = Math.round(y0 + ((y1 - y0) * i) / Math.max(1, w)) - TABLE_TOP;
    ctx.fillStyle = LID_EDGE;
    ctx.fillRect(x, base - 6, 1, 1);
    ctx.fillRect(x, base, 1, 1);
    ctx.fillStyle = i === 0 || i === w ? LID_EDGE : facesCamera ? SCREEN : LID;
    ctx.fillRect(x, base - 5, 1, 5);
  }
}

/** The carafe's water pixels in the boardroom table sprite. */
const WATER = 'UX';

/** Empty the top of the carafe (and only the carafe) as the meeting drinks it. */
export function drawCarafeLevel(ctx: CanvasRenderingContext2D, ax: number, ay: number, level: number): void {
  if (level >= 0.99) return;
  const { px, anchor } = region('iso-boardroom-table', 0, 'TUX');
  const carafe = px.filter((p) => carafeColumn(p.x));
  const water = carafe.filter((p) => WATER.includes(charAt(p)));
  if (water.length === 0) return;
  const top = Math.min(...water.map((p) => p.y));
  const bottom = Math.max(...water.map((p) => p.y));
  const empty = Math.round((1 - level) * (bottom - top + 1));
  paint(ctx, ax, ay, anchor, water, (p) => (p.y < top + empty ? '#e4f3fb' : null));
}

/** The carafe is the one tall glass in the middle of the table (several stacked water rows in one column). */
function carafeColumn(x: number): boolean {
  const s = SPRITES.get('iso-boardroom-table');
  if (!s) return false;
  const rows = s.frames[0]!;
  return rows.filter((r) => WATER.includes(r[x] ?? '.')).length >= 4;
}

function charAt(p: RegionPx): string {
  return SPRITES.get('iso-boardroom-table')?.frames[0]?.[p.y]?.[p.x] ?? '.';
}

/* ------------------------------------------------------------------ studio */

const BOARD = '#eef1f4';
const PENCIL = '#6f7b89';

/** Redraw the drawing desk's sketch to match the work: a wireframe, colour chips or a curve. */
export function drawSketch(ctx: CanvasRenderingContext2D, ax: number, ay: number, sketch: Sketch, swatches: readonly string[]): void {
  const { px, anchor } = region('iso-drawing-desk', 0, 'giE');
  paint(ctx, ax, ay, anchor, px, (p) => sketchPixel(p, sketch, swatches));
}

function sketchPixel(p: RegionPx, sketch: Sketch, swatches: readonly string[]): string {
  const { u, v } = p;
  if (sketch === 'wire') {
    const box = (u0: number, u1: number, v0: number, v1: number): boolean => u >= u0 && u <= u1 && v >= v0 && v <= v1 && (u === u0 || u === u1 || v === v0 || v === v1);
    return box(3, 18, 1, 9) || box(5, 10, 3, 6) || (v === 8 && u >= 12 && u <= 16) ? PENCIL : BOARD;
  }
  if (sketch === 'chips') {
    const chip = Math.floor((u - 4) / 5);
    const colours = swatches.length > 0 ? swatches : ['#f28bb0', '#6cc4b2', '#ffd86b'];
    return u >= 4 && (u - 4) % 5 < 4 && chip < 3 && v >= 3 && v <= 6 ? colours[chip % colours.length]! : BOARD;
  }
  const curve = Math.round(6 + 3 * Math.sin(u / 3));
  return v === curve && u >= 3 && u <= 19 ? '#5ea8f0' : BOARD;
}

/** The drawing desk's lamp switched on: the shade glows and a small cone falls on the board. */
export function drawLampLit(ctx: CanvasRenderingContext2D, ax: number, ay: number): void {
  const { px, anchor } = region('iso-drawing-desk', 0, 'xyz');
  paint(ctx, ax, ay, anchor, px, (p) => (charAt2(p) === 'x' ? '#fff4c2' : charAt2(p) === 'y' ? '#ffe08a' : null));
  const bottom = Math.max(...px.map((p) => p.y));
  const lit = px.filter((p) => p.y === bottom).map((p) => ({ ...p, y: p.y + 1 }));
  paint(ctx, ax, ay, anchor, lit, () => '#fff1c4');
}

function charAt2(p: RegionPx): string {
  return SPRITES.get('iso-drawing-desk')?.frames[0]?.[p.y]?.[p.x] ?? '.';
}

/** Colour chips on the material shelf's top plate: the newest colours from the stylesheets. */
export function drawSwatches(ctx: CanvasRenderingContext2D, ax: number, ay: number, colours: readonly string[]): void {
  const s = SPRITES.get('iso-material-shelf');
  if (!s || colours.length === 0) return;
  const k = 'iso-material-shelf:plate';
  if (!regions.has(k)) regions.set(k, regionSpace(keyPixels(s.frames[0]!, 'h').filter(([x, y]) => x >= 20 && y <= 24)));
  paint(ctx, ax, ay, s.anchor, regions.get(k)!, (p) => {
    const i = Math.floor((p.u - 2) / 5);
    if (p.u < 2 || (p.u - 2) % 5 > 3 || i >= Math.min(3, colours.length) || p.v < 1 || p.v > 2) return null;
    return p.v === 2 ? shadeHex(colours[i]!) : colours[i]!;
  });
}

function shadeHex(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number): string => Math.round(v * 0.78).toString(16).padStart(2, '0');
  return `#${c((n >> 16) & 255)}${c((n >> 8) & 255)}${c(n & 255)}`;
}
