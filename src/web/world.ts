import type { BuildState, FileCard } from '../core/codeboard';
import type { DiffLine, TodoItem } from '../core/types';
import {
  ANNEX,
  ANNEX_DOOR_ROWS,
  ANNEX_SEATS,
  COLS,
  DESKS,
  FURNITURE,
  MAIN_COLS,
  MEETING_SEATS,
  ROWS,
  TILE,
  WALL_ROWS,
  WHITEBOARD,
  BUILD_LIGHT,
  FILE_WALL,
  WINDOWS,
  type Furniture,
  type Rect,
  type Slot,
} from '../core/office';
import { drawChairBack, drawPerson, BOSS_PALETTE, hashString } from './person';
import { drawBody } from './body';
import { drawSprite } from './atlas';
import { chairSprite, drawSpriteFloor, drawSpriteFurniture, drawSpriteWall } from './sprite-world';

/** Everything in the room that is not a coworker: floor, walls, furniture, light. */

export type ScreenMode = 'off' | 'boot' | 'idle' | 'code' | 'term';

export interface Screen {
  readonly mode: ScreenMode;
  readonly lines: readonly DiffLine[];
  /** 0..1 while the monitor is booting. */
  readonly boot?: number;
}

export interface WorldState {
  readonly t: number;
  readonly hour: number;
  readonly screens: ReadonlyMap<number, Screen>;
  readonly notes: ReadonlySet<number>;
  readonly terminalBusy: boolean;
  readonly cabinetBusy: boolean;
  readonly boardTodos: readonly TodoItem[];
  readonly archived: number;
  readonly coffeeBusy: boolean;
  readonly mailBusy: boolean;
  readonly annexInUse: boolean;
  /** Which way the boss is looking: toward whoever is at the boss desk. */
  readonly bossLook: 'down' | 'left' | 'right';
  /** Reports handed in today: they pile up on the boss desk. */
  readonly bossPapers: number;
  /** Shirt colours of the leads in today: their coats hang on the rack by the door. */
  readonly coats: readonly string[];
  /** Desks whose owner is at work right now (for desk lamps at night). */
  readonly busyDesks: ReadonlySet<number>;
  /** Crumpled paper on a desk: one ball per consecutive real failure. */
  readonly deskPapers: ReadonlyMap<number, number>;
  /** Lab wing stations in use right now. */
  readonly kioskBusy: boolean;
  readonly printBusy: boolean;
  readonly studioBusy: boolean;
  readonly build: BuildState;
  readonly files: readonly FileCard[];
  readonly serversUp: number;
}

export interface Drawable {
  readonly sortY: number;
  draw(ctx: CanvasRenderingContext2D): void;
}

const O = '#1b1622';
const px = (n: number): number => n * TILE;

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, outline = true): void {
  if (outline) {
    ctx.fillStyle = O;
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  }
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export function isNight(hour: number): boolean {
  return hour < 6.5 || hour >= 19.25;
}

function skyColor(hour: number): string {
  if (isNight(hour)) return '#1c2448';
  if (hour < 8 || hour > 18) return '#f2a76e';
  return '#8fcdee';
}

export function drawBackground(ctx: CanvasRenderingContext2D, w: WorldState): void {
  if (!drawSpriteFloor(ctx)) {
    drawFloor(ctx);
    drawRugs(ctx);
  }
  drawWalls(ctx, w);
  drawWhiteboard(ctx, w.boardTodos);
  drawBuildLight(ctx, w.build, w.t);
  drawFileWall(ctx, w.files);
}

function drawFloor(ctx: CanvasRenderingContext2D): void {
  for (let y = WALL_ROWS; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (x >= MAIN_COLS) {
        ctx.fillStyle = (x * 3 + y) % 5 === 0 ? '#5d6377' : '#585e72';
        ctx.fillRect(px(x), px(y), TILE, TILE);
        continue;
      }
      ctx.fillStyle = (x + y) % 2 === 0 ? '#b88a5f' : '#b3855b';
      ctx.fillRect(px(x), px(y), TILE, TILE);
      ctx.fillStyle = '#9d7150';
      ctx.fillRect(px(x), px(y) + 15, TILE, 1);
      ctx.fillRect(px(x) + ((y * 7) % 16), px(y), 1, 15);
    }
  }
}

function rug(ctx: CanvasRenderingContext2D, r: Rect, base: string, edge: string): void {
  ctx.fillStyle = edge;
  ctx.fillRect(px(r.x), px(r.y), px(r.w), px(r.h));
  ctx.fillStyle = base;
  ctx.fillRect(px(r.x) + 3, px(r.y) + 3, px(r.w) - 6, px(r.h) - 6);
}

function drawRugs(ctx: CanvasRenderingContext2D): void {
  rug(ctx, { x: 6, y: 5, w: 15, h: 9 }, '#53677f', '#465870');
  rug(ctx, { x: 23, y: 2, w: 6, h: 6 }, '#7a4f63', '#663f52');
}

function drawWalls(ctx: CanvasRenderingContext2D, w: WorldState): void {
  if (!drawSpriteWall(ctx, w)) {
    const wallH = px(WALL_ROWS);
    ctx.fillStyle = '#e8dac0';
    ctx.fillRect(0, 0, px(COLS), wallH);
    ctx.fillStyle = '#e0d0b3';
    for (let x = 0; x < px(COLS); x += 8) ctx.fillRect(x, 4, 1, wallH - 8);
    ctx.fillStyle = '#3a3346';
    ctx.fillRect(0, 0, px(COLS), 3);
    ctx.fillStyle = '#7a6650';
    ctx.fillRect(0, wallH - 3, px(COLS), 3);
    WINDOWS.forEach((win) => drawWindow(ctx, win, w));
  }
  ctx.fillStyle = '#3a3346';
  ctx.fillRect(0, 0, 6, px(ROWS));
  ctx.fillRect(px(COLS) - 6, 0, 6, px(ROWS));
  ctx.fillRect(0, px(ROWS - 1) + 10, px(COLS), 6);
  drawDivider(ctx);
  ctx.fillStyle = '#6d5641';
  ctx.fillRect(px(14), px(ROWS - 1) + 10, px(2), 6);
  ctx.fillStyle = '#c9a66b';
  ctx.fillRect(px(14) + 2, px(ROWS - 1) + 6, px(2) - 4, 4);
}

function drawDivider(ctx: CanvasRenderingContext2D): void {
  const x = px(MAIN_COLS - 1) + 4;
  ctx.fillStyle = '#3a3346';
  ctx.fillRect(x + 3, 0, 2, px(WALL_ROWS));
  for (let y = WALL_ROWS; y < ROWS - 1; y++) {
    if (ANNEX_DOOR_ROWS.includes(y)) continue;
    ctx.fillStyle = '#3a3346';
    ctx.fillRect(x, px(y), 8, TILE);
    ctx.fillStyle = '#4c4566';
    ctx.fillRect(x, px(y), 8, 1);
  }
  const top = px(ANNEX_DOOR_ROWS[0]!);
  ctx.fillStyle = '#c9a66b';
  ctx.fillRect(x, top - 2, 8, 2);
  ctx.fillRect(x, top + px(ANNEX_DOOR_ROWS.length), 8, 2);
  box(ctx, px(ANNEX.x) + 4, 8, 30, 9, '#2f3557');
  ctx.fillStyle = '#ffb547';
  for (let i = 0; i < 6; i++) ctx.fillRect(px(ANNEX.x) + 7 + i * 4, 12, 2, 1);
}

function drawWindow(ctx: CanvasRenderingContext2D, r: Rect, w: WorldState): void {
  const x = px(r.x) + 2;
  const y = 6;
  const wd = px(r.w) - 4;
  const h = px(r.h) - 12;
  box(ctx, x, y, wd, h, '#7a6650');
  ctx.fillStyle = skyColor(w.hour);
  ctx.fillRect(x + 2, y + 2, wd - 4, h - 4);
  if (isNight(w.hour)) {
    ctx.fillStyle = '#f6f1c9';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 4 + ((i * 11) % (wd - 8)), y + 4 + ((i * 5) % (h - 8)), 1, 1);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x + 4, y + 4, 3, h - 8);
  }
  ctx.fillStyle = '#7a6650';
  ctx.fillRect(x + Math.floor(wd / 2) - 1, y, 2, h);
}

export const BOARD = { x: px(WHITEBOARD.x) + 4, y: 5, w: px(WHITEBOARD.w) - 8, h: px(WHITEBOARD.h) - 11 } as const;

function drawWhiteboard(ctx: CanvasRenderingContext2D, todos: readonly TodoItem[]): void {
  const { x, y, w, h } = BOARD;
  box(ctx, x, y, w, h, '#f7f6f0');
  ctx.fillStyle = '#9aa0ad';
  ctx.fillRect(x, y + h, w, 2);
  ctx.fillStyle = '#e4574e';
  ctx.fillRect(x + w - 10, y + h, 3, 1);
  ctx.fillStyle = '#3f8fd8';
  ctx.fillRect(x + w - 6, y + h, 3, 1);
  if (todos.length > 0) {
    const done = todos.filter((t) => t.status === 'completed').length;
    ctx.fillStyle = '#d9dde6';
    ctx.fillRect(x + 3, y + h - 4, w - 6, 2);
    ctx.fillStyle = '#3f9d5d';
    ctx.fillRect(x + 3, y + h - 4, Math.round(((w - 6) * done) / todos.length), 2);
    return;
  }
  SCRIBBLES.forEach((l, i) => {
    ctx.fillStyle = l.sign === '+' ? '#3f9d5d' : '#4467b8';
    ctx.fillRect(x + 4, y + 4 + i * 4, 2, 2);
    ctx.fillStyle = l.sign === '+' ? '#9fc9ab' : '#5c6b8e';
    ctx.fillRect(x + 8, y + 4 + i * 4, Math.min(w - 14, 8 + l.text.length * 1.4), 2);
  });
}

const SCRIBBLES: readonly DiffLine[] = [
  { sign: ' ', text: 'ship it' },
  { sign: '+', text: 'coffee first, then code' },
  { sign: ' ', text: 'tests' },
];

export function furnitureDrawables(w: WorldState): Drawable[] {
  const pieces = FURNITURE.map((f) => ({ sortY: px(f.rect.y + f.rect.h) - 1, draw: (ctx: CanvasRenderingContext2D) => drawFurniture(ctx, f, w) }));
  const chairs = [...MEETING_SEATS, ...ANNEX_SEATS].map((s) => chairDrawable(s));
  return [...pieces, ...chairs];
}

/** Chairs sit behind whoever uses them, except back-facing ones which sit in front. */
function chairDrawable(s: Slot): Drawable {
  const x = px(s.x) + 8;
  const y = px(s.y) + 14;
  const sprite = chairSprite(s.face);
  if (s.face === 'up') {
    return { sortY: y + 0.5, draw: (ctx) => (sprite ? drawSprite(ctx, sprite, x, y + 3) : drawChairBack(ctx, x, y)) };
  }
  return {
    sortY: y - 0.5,
    draw: (ctx) => {
      if (s.face === 'down' && sprite) {
        drawSprite(ctx, sprite, x, y + 1);
        return;
      }
      if (s.face === 'down') {
        box(ctx, x - 6, y - 25, 12, 14, '#3b3550');
        ctx.fillStyle = '#4c4566';
        ctx.fillRect(x - 6, y - 25, 12, 2);
        return;
      }
      const bx = s.face === 'right' ? x - 7 : x + 5;
      box(ctx, bx, y - 20, 2, 16, '#3b3550');
      box(ctx, x - 5, y - 7, 10, 4, '#3b3550');
    },
  };
}

function drawFurniture(ctx: CanvasRenderingContext2D, f: Furniture, w: WorldState): void {
  if (drawSpriteFurniture(ctx, f, w)) return;
  const X = px(f.rect.x);
  const Y = px(f.rect.y);
  switch (f.kind) {
    case 'desk':
      return drawDesk(ctx, X, Y, f.desk ?? 0, w);
    case 'shelf':
      return drawShelf(ctx, X, Y, px(f.rect.w));
    case 'cabinet':
      return drawCabinet(ctx, X, Y, f.rect.h, w.cabinetBusy);
    case 'terminal':
      return drawTerminal(ctx, X, Y, w);
    case 'rack':
      return drawRack(ctx, X, Y, w);
    case 'plant':
      return drawPlant(ctx, X, Y, w.t);
    case 'glass':
      ctx.fillStyle = 'rgba(190,228,242,0.35)';
      ctx.fillRect(X + 6, Y - 10, 4, px(f.rect.h) + 10);
      ctx.fillStyle = '#8c9aa8';
      ctx.fillRect(X + 6, Y - 10, 4, 2);
      ctx.fillRect(X + 6, Y + px(f.rect.h) - 2, 4, 2);
      return;
    case 'bossChair':
      box(ctx, X + 2, Y - 6, 12, 14, '#6b2f3f');
      ctx.fillStyle = '#82404f';
      ctx.fillRect(X + 3, Y - 5, 10, 2);
      if (!drawBody(ctx, X + 8, Y + 13, BOSS_POSE(w.t, w.bossLook), BOSS_PALETTE, { key: 'boss', t: w.t, badge: null })) {
        drawPerson(ctx, X + 8, Y + 13, BOSS_POSE(w.t, w.bossLook), BOSS_PALETTE);
      }
      return;
    case 'bossDesk':
      return drawBossDesk(ctx, X, Y, w.bossPapers);
    case 'archive':
      return drawArchive(ctx, X, Y, w.archived);
    case 'mail':
      return drawMail(ctx, X, Y, w.mailBusy, w.t);
    case 'coffee':
      return drawCoffee(ctx, X, Y, w.t, w.coffeeBusy);
    case 'table':
      return drawMeetingTable(ctx, X, Y);
    case 'kiosk':
      return drawKiosk(ctx, X, Y, w.kioskBusy, w.t);
    case 'printer':
      return drawPrinter(ctx, X, Y, w.printBusy, w.t);
    case 'easel':
      return drawEasel(ctx, X, Y, w.studioBusy, w.t);
    case 'coatrack':
      return drawCoatRack(ctx, X, Y, w.coats);
    case 'bench':
      return drawBench(ctx, X, Y, px(f.rect.w));
  }
}

const BOSS_POSE = (t: number, dir: 'down' | 'left' | 'right') =>
  ({ dir, step: 0, seated: true, arms: 'down', frame: 0, headDown: false, lift: 0, blink: t % 4000 < 150 }) as const;

function drawDesk(ctx: CanvasRenderingContext2D, X: number, Y: number, index: number, w: WorldState): void {
  box(ctx, X + 1, Y + 1, 46, 10, '#a77850');
  ctx.fillStyle = '#b98a5f';
  ctx.fillRect(X + 1, Y + 1, 46, 2);
  box(ctx, X + 1, Y + 11, 46, 4, '#7e573a', false);
  ctx.fillStyle = '#5e4029';
  ctx.fillRect(X + 2, Y + 15, 3, 1);
  ctx.fillRect(X + 43, Y + 15, 3, 1);
  const sx = X + 16;
  box(ctx, sx + 6, Y + 2, 4, 3, '#2a2633', false);
  box(ctx, sx, Y - 9, 16, 11, '#2a2633');
  drawScreen(ctx, sx + 1, Y - 8, 14, 8, w.screens.get(index), w.t);
  box(ctx, sx + 3, Y + 6, 10, 2, '#d4d0c8');
  box(ctx, X + 38, Y + 3, 3, 4, ['#e4574e', '#3f8fd8', '#f2a93b'][index % 3]!);
  const lampOn = isNight(w.hour) && w.busyDesks.has(index);
  box(ctx, X + 4, Y - 2, 2, 5, '#3a3346', false);
  box(ctx, X + 2, Y - 5, 6, 3, lampOn ? '#ffd27a' : '#6b6380');
  const balls = Math.min(6, w.deskPapers.get(index) ?? 0);
  for (let i = 0; i < balls; i++) {
    const bx = X + 28 + (i % 3) * 3 + (i > 2 ? 1 : 0);
    const by = Y + 2 + (i > 2 ? 3 : 0);
    box(ctx, bx, by, 3, 3, i % 2 === 0 ? '#f4efe1' : '#dcd5c3');
  }
  if (w.notes.has(index)) {
    box(ctx, X + 5, Y + 4, 7, 6, '#f4efe1');
    ctx.fillStyle = '#9b97a6';
    ctx.fillRect(X + 6, Y + 6, 5, 1);
    ctx.fillRect(X + 6, Y + 8, 4, 1);
  }
}

function drawScreen(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: Screen | undefined, t: number): void {
  const mode = s?.mode ?? 'off';
  ctx.fillStyle = mode === 'off' ? '#151320' : mode === 'term' ? '#0f1a14' : '#1a2336';
  ctx.fillRect(x, y, w, h);
  if (mode === 'boot') {
    const p = s?.boot ?? 0;
    ctx.fillStyle = p < 0.35 ? '#0b0a12' : '#1a2336';
    ctx.fillRect(x, y, w, h);
    if (p >= 0.35) {
      ctx.fillStyle = '#2b3b57';
      ctx.fillRect(x + 2, y + h - 3, w - 4, 1);
      ctx.fillStyle = '#7fb3ff';
      ctx.fillRect(x + 2, y + h - 3, Math.round((w - 4) * Math.min(1, (p - 0.35) / 0.65)), 1);
      ctx.fillRect(x + Math.floor(w / 2) - 1, y + 2, 2, 2);
    }
    return;
  }
  if (mode === 'idle') {
    ctx.fillStyle = '#3d5a80';
    ctx.fillRect(x + 2 + Math.floor((t / 400) % (w - 5)), y + 3, 2, 2);
    return;
  }
  if (mode === 'off' || !s) return;
  const scroll = Math.floor(t / 250);
  const lines = s.lines.length > 0 ? s.lines : [{ sign: ' ', text: '........' } as DiffLine];
  for (let i = 0; i < 4; i++) {
    const l = lines[(scroll + i) % lines.length]!;
    ctx.fillStyle = l.sign === '+' ? '#5fd38a' : l.sign === '-' ? '#ef6b6b' : mode === 'term' ? '#7ee0a0' : '#8ea6c8';
    ctx.fillRect(x + 1 + (l.text.search(/\S/) > 1 ? 2 : 0), y + 1 + i * 2, Math.max(2, Math.min(w - 3, l.text.trim().length / 3)), 1);
  }
}

function drawShelf(ctx: CanvasRenderingContext2D, X: number, Y: number, w: number): void {
  box(ctx, X, Y - 20, w, 34, '#6b4a33');
  ctx.fillStyle = '#4e3524';
  for (let row = 0; row < 3; row++) {
    const ry = Y - 18 + row * 11;
    ctx.fillRect(X + 2, ry, w - 4, 9);
    for (let bx = X + 3; bx < X + w - 4; bx += 3) {
      const h = hashString(`${bx}:${row}`);
      ctx.fillStyle = ['#c0504d', '#4f81bd', '#9bbb59', '#f2c14e', '#8064a2', '#e8e3d9'][h % 6]!;
      ctx.fillRect(bx, ry + 1 + (h % 3), 2, 8 - (h % 3));
    }
    ctx.fillStyle = '#4e3524';
  }
}

function drawCabinet(ctx: CanvasRenderingContext2D, X: number, Y: number, rows: number, busy: boolean): void {
  box(ctx, X + 2, Y - 8, 11, px(rows) + 6, '#8d95a6');
  for (let i = 0; i < rows * 2; i++) {
    const dy = Y - 6 + i * 8;
    ctx.fillStyle = '#737b8c';
    ctx.fillRect(X + 12, dy, 2, 6);
    ctx.fillStyle = '#c9ced8';
    ctx.fillRect(X + 13, dy + 2, 1, 2);
  }
  if (busy) {
    box(ctx, X + 13, Y + 12, 6, 7, '#a4acbc');
    ctx.fillStyle = '#f4efe1';
    ctx.fillRect(X + 14, Y + 10, 4, 3);
  }
}

function drawTerminal(ctx: CanvasRenderingContext2D, X: number, Y: number, w: WorldState): void {
  box(ctx, X + 1, Y, 12, 30, '#7d5a3c');
  box(ctx, X + 3, Y + 4, 6, 14, '#2a2633');
  ctx.fillStyle = w.terminalBusy ? '#123522' : '#121a16';
  ctx.fillRect(X + 4, Y + 5, 4, 12);
  if (w.terminalBusy) {
    ctx.fillStyle = '#7ee0a0';
    const s = Math.floor(w.t / 180);
    for (let i = 0; i < 5; i++) ctx.fillRect(X + 5, Y + 6 + ((i * 2 + s) % 11), 2, 1);
  }
  box(ctx, X + 9, Y + 20, 3, 7, '#d4d0c8');
}

export const FILE_WALL_BOX = { x: px(FILE_WALL.x) + 2, y: 5, w: px(FILE_WALL.w) - 4, h: px(FILE_WALL.h) - 11 } as const;

function drawFileWall(ctx: CanvasRenderingContext2D, files: readonly FileCard[]): void {
  const { x, y, w, h } = FILE_WALL_BOX;
  box(ctx, x, y, w, h, '#b58a5a');
  ctx.fillStyle = '#a57b4d';
  for (let i = 0; i < w; i += 5) ctx.fillRect(x + i, y + ((i * 7) % h), 1, 1);
  files.slice(0, 8).forEach((f, i) => {
    const cx = x + 2 + (i % 4) * 11;
    const cy = y + 2 + Math.floor(i / 4) * 9;
    box(ctx, cx, cy, 9, 7, f.edits > 0 ? '#fff1b8' : '#f4efe1', false);
    ctx.fillStyle = f.edits > 0 ? '#e4574e' : '#4467b8';
    ctx.fillRect(cx + 4, cy, 1, 1);
    if (f.added > 0) {
      ctx.fillStyle = '#3f9d5d';
      ctx.fillRect(cx + 1, cy + 5, Math.min(7, 1 + Math.floor(f.added / 3)), 1);
    }
  });
}

function drawBuildLight(ctx: CanvasRenderingContext2D, state: BuildState, t: number): void {
  const x = px(BUILD_LIGHT.x) + 4;
  const y = 8;
  box(ctx, x, y, 8, 12, '#2d2a38');
  const pulse = Math.floor(t / 400) % 2 === 0;
  const on = { none: '#3a3346', running: pulse ? '#ffb547' : '#8a5f1c', pass: '#5fd38a', fail: '#ff6b6b' }[state];
  box(ctx, x + 2, y + 2, 4, 4, on, false);
  ctx.fillStyle = '#4c4566';
  ctx.fillRect(x + 2, y + 8, 4, 2);
}

function drawRack(ctx: CanvasRenderingContext2D, X: number, Y: number, w: WorldState): void {
  box(ctx, X + 1, Y - 12, 13, 42, '#2d2a38');
  const speed = w.terminalBusy ? 90 : 600;
  for (let i = 0; i < 9; i++) {
    const on = (Math.floor(w.t / speed) + i * 3) % 4 !== 0;
    ctx.fillStyle = '#3c3849';
    ctx.fillRect(X + 3, Y - 10 + i * 4, 9, 3);
    ctx.fillStyle = on ? (i % 3 === 0 ? '#f2a93b' : '#5fd38a') : '#24402f';
    ctx.fillRect(X + 10, Y - 9 + i * 4, 1, 1);
  }
  for (let i = 0; i < Math.min(9, w.serversUp); i++) {
    ctx.fillStyle = Math.floor(w.t / 900 + i) % 5 === 0 ? '#9fffc0' : '#5fd38a';
    ctx.fillRect(X + 4, Y - 9 + i * 4, 3, 1);
  }
}

function drawPlant(ctx: CanvasRenderingContext2D, X: number, Y: number, t: number): void {
  const sway = Math.round(Math.sin(t / 900 + X) * 0.8);
  box(ctx, X + 4, Y + 7, 8, 7, '#b0603a');
  ctx.fillStyle = '#c97a4f';
  ctx.fillRect(X + 4, Y + 7, 8, 2);
  box(ctx, X + 3 + sway, Y - 4, 10, 10, '#3f8f55');
  ctx.fillStyle = '#5fb36f';
  ctx.fillRect(X + 5 + sway, Y - 3, 3, 3);
  ctx.fillRect(X + 9 + sway, Y + 1, 2, 3);
}

function drawBossDesk(ctx: CanvasRenderingContext2D, X: number, Y: number, papers: number): void {
  box(ctx, X, Y - 2, 48, 13, '#5b3a29');
  ctx.fillStyle = '#6e4835';
  ctx.fillRect(X, Y - 2, 48, 2);
  box(ctx, X, Y + 11, 48, 4, '#472c1f', false);
  box(ctx, X + 19, Y + 4, 10, 4, '#d9b45a');
  box(ctx, X + 3, Y - 8, 3, 8, '#2a2633');
  box(ctx, X + 1, Y - 11, 7, 4, '#f2c14e');
  box(ctx, X + 38, Y + 1, 6, 4, '#f4efe1');
  for (let i = 0; i < Math.min(8, papers); i++) {
    box(ctx, X + 30 + (i % 2), Y + 3 - i, 7, 3, i % 3 === 2 ? '#e9e1cc' : '#f4efe1');
  }
}

function drawMeetingTable(ctx: CanvasRenderingContext2D, X: number, Y: number): void {
  box(ctx, X + 2, Y + 1, 44, 24, '#a77850');
  ctx.fillStyle = '#b98a5f';
  ctx.fillRect(X + 2, Y + 1, 44, 2);
  box(ctx, X + 2, Y + 25, 44, 4, '#7e573a', false);
  box(ctx, X + 7, Y + 6, 8, 6, '#f4efe1');
  box(ctx, X + 30, Y + 12, 9, 6, '#f4efe1');
  ctx.fillStyle = '#9b97a6';
  ctx.fillRect(X + 8, Y + 8, 6, 1);
  ctx.fillRect(X + 31, Y + 14, 7, 1);
  box(ctx, X + 20, Y + 9, 8, 5, '#2a2633');
  ctx.fillStyle = '#3d5a80';
  ctx.fillRect(X + 21, Y + 10, 6, 3);
  box(ctx, X + 38, Y + 4, 3, 3, '#e4574e');
}

function drawKiosk(ctx: CanvasRenderingContext2D, X: number, Y: number, busy: boolean, t: number): void {
  box(ctx, X + 2, Y + 4, 44, 8, '#4a4458');
  for (let i = 0; i < 3; i++) {
    const sx = X + 3 + i * 15;
    box(ctx, sx + 5, Y + 1, 3, 4, '#2a2633', false);
    box(ctx, sx, Y - 11, 13, 12, '#2a2633');
    ctx.fillStyle = busy ? '#e9eef7' : '#1a2336';
    ctx.fillRect(sx + 1, Y - 10, 11, 10);
    if (!busy) continue;
    ctx.fillStyle = '#c9d3e6';
    ctx.fillRect(sx + 1, Y - 10, 11, 2);
    ctx.fillStyle = '#7fb3ff';
    ctx.fillRect(sx + 2, Y - 9, 5, 1);
    const load = Math.floor(t / 250 + i * 2) % 6;
    ctx.fillStyle = '#8a93a6';
    for (let r = 0; r < Math.min(load, 4); r++) ctx.fillRect(sx + 2, Y - 7 + r * 2, 9 - (r % 2) * 3, 1);
    ctx.fillStyle = '#1b1622';
    ctx.fillRect(sx + 3 + Math.floor(t / 300 + i) % 7, Y - 5 + Math.floor(t / 500) % 3, 1, 2);
  }
}

function drawPrinter(ctx: CanvasRenderingContext2D, X: number, Y: number, busy: boolean, t: number): void {
  box(ctx, X + 2, Y + 3, 28, 9, '#7d5a3c');
  box(ctx, X + 6, Y - 6, 20, 10, '#d4d0c8');
  ctx.fillStyle = '#a5aab6';
  ctx.fillRect(X + 6, Y - 6, 20, 2);
  ctx.fillStyle = busy && t % 500 < 250 ? '#5fd38a' : '#3a3346';
  ctx.fillRect(X + 22, Y - 3, 2, 2);
  const out = busy ? Math.floor(t / 120) % 7 : 0;
  box(ctx, X + 10, Y + 3 - out, 12, 2 + out, '#f4efe1');
  ctx.fillStyle = '#9b97a6';
  if (out > 2) ctx.fillRect(X + 12, Y + 4 - out, 8, 1);
}

const PAINT = ['#e4574e', '#3f8fd8', '#f2c14e', '#4fb477', '#9b6bd6'];

function drawEasel(ctx: CanvasRenderingContext2D, X: number, Y: number, busy: boolean, t: number): void {
  box(ctx, X + 6, Y - 2, 2, 14, '#7e573a', false);
  box(ctx, X + 18, Y - 2, 2, 14, '#7e573a', false);
  box(ctx, X + 2, Y - 16, 22, 16, '#f7f6f0');
  const strokes = busy ? 3 + (Math.floor(t / 700) % 6) : 3;
  for (let i = 0; i < strokes; i++) {
    ctx.fillStyle = PAINT[i % PAINT.length]!;
    ctx.fillRect(X + 4 + ((i * 5) % 16), Y - 14 + ((i * 3) % 11), 4 + (i % 3), 2);
  }
  box(ctx, X + 32, Y + 2, 12, 7, '#c08a52');
  PAINT.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(X + 33 + (i % 3) * 3, Y + 3 + Math.floor(i / 3) * 3, 2, 2);
  });
}

function drawCoatRack(ctx: CanvasRenderingContext2D, X: number, Y: number, coats: readonly string[]): void {
  box(ctx, X + 7, Y - 14, 2, 26, '#5e4029');
  box(ctx, X + 3, Y + 10, 10, 2, '#5e4029');
  box(ctx, X + 4, Y - 15, 8, 2, '#7e573a');
  coats.slice(0, 4).forEach((color, i) => {
    const cx = X + (i % 2 === 0 ? 1 : 9);
    const cy = Y - 12 + Math.floor(i / 2) * 9;
    box(ctx, cx, cy, 5, 9, color);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(cx + 3, cy, 2, 9);
  });
}

function drawBench(ctx: CanvasRenderingContext2D, X: number, Y: number, w: number): void {
  box(ctx, X + 1, Y + 1, w - 2, 11, '#8d6b4a');
  ctx.fillStyle = '#9e7b57';
  ctx.fillRect(X + 1, Y + 1, w - 2, 2);
  box(ctx, X + 1, Y + 12, w - 2, 3, '#6b4f36', false);
  for (let i = 0; i < 6; i++) {
    const lx = X + i * 32 + 3;
    box(ctx, lx, Y + 3, 10, 4, '#2a2633');
    ctx.fillStyle = '#3d5a80';
    ctx.fillRect(lx + 1, Y + 4, 8, 2);
  }
}

function drawArchive(ctx: CanvasRenderingContext2D, X: number, Y: number, archived: number): void {
  const n = Math.min(6, 2 + archived);
  for (let i = 0; i < n; i++) {
    const bx = X + 2 + (i % 3) * 15;
    const by = Y + 3 - Math.floor(i / 3) * 9;
    box(ctx, bx, by, 13, 9, '#c08a52');
    ctx.fillStyle = '#9c6b3c';
    ctx.fillRect(bx, by + 3, 13, 1);
    ctx.fillStyle = '#f4efe1';
    ctx.fillRect(bx + 4, by + 5, 5, 2);
  }
}

function drawMail(ctx: CanvasRenderingContext2D, X: number, Y: number, busy: boolean, t: number): void {
  box(ctx, X + 2, Y + 1, 28, 11, '#7d5a3c');
  box(ctx, X + 5, Y - 3, 9, 5, '#d9d4c7');
  ctx.fillStyle = '#f4efe1';
  ctx.fillRect(X + 6, Y - 6, 7, 3);
  box(ctx, X + 19, Y - 2, 8, 4, busy && t % 400 < 200 ? '#e4574e' : '#3a3346');
}

function drawCoffee(ctx: CanvasRenderingContext2D, X: number, Y: number, t: number, busy: boolean): void {
  box(ctx, X + 1, Y + 1, 62, 11, '#8a8f9c');
  ctx.fillStyle = '#a5aab6';
  ctx.fillRect(X + 1, Y + 1, 62, 2);
  box(ctx, X + 30, Y - 14, 14, 16, '#2d2a38');
  ctx.fillStyle = busy ? '#e4574e' : '#5fd38a';
  ctx.fillRect(X + 32, Y - 12, 2, 2);
  ctx.fillStyle = '#151320';
  ctx.fillRect(X + 34, Y - 6, 6, 5);
  box(ctx, X + 8, Y - 2, 4, 4, '#f4efe1');
  box(ctx, X + 14, Y - 2, 4, 4, '#e4574e');
  const steam = Math.floor(t / 300) % 3;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillRect(X + 36 + (steam === 1 ? 1 : 0), Y - 18 - steam, 1, 2);
  ctx.fillRect(X + 38 - (steam === 2 ? 1 : 0), Y - 20 + steam, 1, 2);
}

/** Night tint plus warm pools of light from active screens and lamps. */
export function drawLighting(ctx: CanvasRenderingContext2D, w: WorldState): void {
  if (!w.annexInUse) {
    ctx.fillStyle = 'rgba(10,9,22,0.62)';
    ctx.fillRect(px(ANNEX.x), 0, px(COLS - ANNEX.x), px(ROWS));
  }
  if (!isNight(w.hour)) {
    ctx.fillStyle = 'rgba(255,236,190,0.07)';
    for (const win of WINDOWS) {
      ctx.beginPath();
      ctx.moveTo(px(win.x), px(WALL_ROWS));
      ctx.lineTo(px(win.x + win.w), px(WALL_ROWS));
      ctx.lineTo(px(win.x + win.w) - 20, px(WALL_ROWS + 5));
      ctx.lineTo(px(win.x) - 20, px(WALL_ROWS + 5));
      ctx.fill();
    }
    return;
  }
  ctx.fillStyle = 'rgba(14,16,44,0.5)';
  ctx.fillRect(0, 0, px(COLS), px(ROWS));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = (x: number, y: number, r: number, color: string): void => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  DESKS.forEach((d, i) => {
    const mode = w.screens.get(i)?.mode ?? 'off';
    if (mode !== 'off') glow(px(d.seat.x) + 8, px(d.rect.y), 34, 'rgba(90,140,220,0.32)');
    if (w.busyDesks.has(i)) glow(px(d.rect.x) + 5, px(d.rect.y) - 2, 26, 'rgba(255,200,110,0.4)');
  });
  glow(px(24) + 4, px(4) - 8, 40, 'rgba(255,200,110,0.35)');
  if (w.terminalBusy) glow(px(1) + 8, px(11) + 10, 30, 'rgba(110,230,150,0.3)');
  glow(px(27) + 4, px(15) - 6, 26, 'rgba(255,170,110,0.22)');
  ctx.restore();
}
