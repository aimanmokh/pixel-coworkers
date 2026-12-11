import { ANNEX_DOOR_ROWS, BOSS_SEAT, COLS, DESKS, FURNITURE, MAIN_COLS, MEETING_SEATS, ANNEX_SEATS, ROWS, TILE, WALL_ROWS, WINDOWS, type Furniture, type FurnitureKind } from '../core/office';
import { drawSprite, frameCount, hasSprite, type Recolor } from './atlas';
import { SPRITES } from './sprites/index';
import { drawBody, personRecolor } from './body';
import { BOSS_PALETTE } from './person';
import type { Character } from './character';
import { frontFace } from './face';
import type { Palette, Pose } from './person';
import { isNight, type WorldState } from './world';

/**
 * Isometric view of the same office: the grid, characters and furniture are
 * unchanged; only the drawing is projected 2:1. Grid +x goes screen
 * down-right, +y goes down-left. Sprites prefixed "iso-" are used when they
 * exist; otherwise objects are drawn as shaded blocks.
 */

const HALF_W = 16;
const HALF_H = 8;
const WALL_H = 40;
const ORIGIN_X = ROWS * HALF_W;
const ORIGIN_Y = WALL_H + 6;

export const ISO_W = (COLS + ROWS) * HALF_W;
export const ISO_H = ORIGIN_Y + (COLS + ROWS) * HALF_H + 8;

/** Screen position (in the iso canvas) of grid point (tx, ty). */
export function isoPoint(tx: number, ty: number): [number, number] {
  return [ORIGIN_X + (tx - ty) * HALF_W, ORIGIN_Y + (tx + ty) * HALF_H];
}

/** Top-down world pixels (as characters store them) to the iso canvas. */
export function projectWorld(x: number, y: number): [number, number] {
  return isoPoint(x / TILE, (y - 6) / TILE);
}

/** Width of the iso canvas region that shows the first `cols` columns. */
export function isoCropWidth(cols: number): number {
  return (ROWS + cols) * HALF_W;
}

export function isoCropHeight(cols: number): number {
  return ORIGIN_Y + (cols + ROWS) * HALF_H + 8;
}

interface Block {
  readonly top: string;
  readonly left: string;
  readonly right: string;
  readonly height: number;
}

const BLOCKS: Partial<Record<FurnitureKind, Block>> = {
  desk: { top: '#c99a68', left: '#a87850', right: '#7e573a', height: 12 },
  shelf: { top: '#8a6142', left: '#6b4a33', right: '#4e3524', height: 34 },
  cabinet: { top: '#b9c0cc', left: '#8d95a6', right: '#6d7486', height: 30 },
  terminal: { top: '#c99a68', left: '#a87850', right: '#7e573a', height: 12 },
  rack: { top: '#4c4566', left: '#2d2a38', right: '#1f1c28', height: 40 },
  plant: { top: '#5fb36f', left: '#3f8f55', right: '#2e6e3f', height: 22 },
  bossDesk: { top: '#7a5038', left: '#5b3a29', right: '#432a1d', height: 13 },
  archive: { top: '#d9a46b', left: '#c08a52', right: '#9c6b3c', height: 12 },
  mail: { top: '#a87850', left: '#7d5a3c', right: '#5e4029', height: 12 },
  coffee: { top: '#b9bdc7', left: '#8a8f9c', right: '#6c7180', height: 14 },
  table: { top: '#c99a68', left: '#a87850', right: '#7e573a', height: 11 },
  bench: { top: '#b08a62', left: '#8d6b4a', right: '#6b4f36', height: 11 },
  coatrack: { top: '#7e573a', left: '#5e4029', right: '#4a3020', height: 26 },
  kiosk: { top: '#6b6380', left: '#4a4458', right: '#36314a', height: 14 },
  printer: { top: '#e2ded6', left: '#d4d0c8', right: '#a8a49c', height: 12 },
  easel: { top: '#f7f6f0', left: '#d9cfb8', right: '#b5a88c', height: 26 },
  glass: { top: '#cfe9f3', left: '#a8d4e4', right: '#8bbfd3', height: 30 },
};

const ISO_SPRITE: Partial<Record<FurnitureKind, string>> = {
  desk: 'iso-desk',
  plant: 'iso-plant',
  cabinet: 'iso-cabinet',
  rack: 'iso-server-rack',
  bossDesk: 'iso-boss-desk',
  table: 'iso-meeting-table',
  coffee: 'iso-coffee-counter',
  shelf: 'iso-bookshelf',
};

function poly(ctx: CanvasRenderingContext2D, pts: ReadonlyArray<readonly [number, number]>, fill: string): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(27,22,34,0.9)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** A shaded box over a w x h footprint at (x, y), `height` px tall. */
function drawBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, b: Block): void {
  const lift = (p: [number, number]): [number, number] => [p[0], p[1] - b.height];
  const a = isoPoint(x, y);
  const bx = isoPoint(x + w, y);
  const c = isoPoint(x + w, y + h);
  const d = isoPoint(x, y + h);
  poly(ctx, [d, c, lift(c), lift(d)], b.left);
  poly(ctx, [bx, c, lift(c), lift(bx)], b.right);
  poly(ctx, [lift(a), lift(bx), lift(c), lift(d)], b.top);
}

function floorColour(x: number, y: number): string {
  if (x >= MAIN_COLS) return (x + y) % 2 === 0 ? '#5d6377' : '#585e72';
  if (x >= 23 && y < 8) return (x + y) % 2 === 0 ? '#7a4f63' : '#714a5c';
  if (x >= 6 && x < 21 && y >= 5 && y < 14) return (x + y) % 2 === 0 ? '#58697f' : '#53647a';
  return (x + y) % 2 === 0 ? '#c4956a' : '#bb8d62';
}

function floorSprite(x: number, y: number): string | null {
  if (x >= MAIN_COLS) return hasSprite('iso-floor-carpet') ? 'iso-floor-carpet' : null;
  if (x >= 23 && y < 8) return hasSprite('iso-floor-carpet-b') ? 'iso-floor-carpet-b' : null;
  if (x >= 6 && x < 21 && y >= 5 && y < 14) return hasSprite('iso-floor-carpet') ? 'iso-floor-carpet' : null;
  return hasSprite('iso-floor-wood') ? 'iso-floor-wood' : null;
}

function drawFloor(ctx: CanvasRenderingContext2D, cols: number): void {
  for (let y = WALL_ROWS; y < ROWS - 1; y++) {
    for (let x = 1; x < Math.min(cols, COLS - 1); x++) {
      const [tx, ty] = isoPoint(x, y);
      const sprite = floorSprite(x, y);
      if (sprite && drawSprite(ctx, sprite, tx, ty, { frame: sprite === 'iso-floor-wood' ? 0 : 0 })) continue;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + HALF_W, ty + HALF_H);
      ctx.lineTo(tx, ty + 2 * HALF_H);
      ctx.lineTo(tx - HALF_W, ty + HALF_H);
      ctx.closePath();
      ctx.fillStyle = floorColour(x, y);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.stroke();
    }
  }
}

const WALL: Block = { top: '#3a3346', left: '#e8dac0', right: '#d6c6a8', height: WALL_H };

function isWindow(x: number): boolean {
  return WINDOWS.some((w) => x >= w.x && x < w.x + w.w);
}

/** Back wall along x and left wall along y, drawn before everything else. */
function drawWalls(ctx: CanvasRenderingContext2D, night: boolean, cols: number): void {
  for (let x = 1; x < Math.min(cols, COLS - 1); x++) {
    const sprite = isWindow(x) ? 'iso-window-x' : 'iso-wall-x';
    const [tx, ty] = isoPoint(x, WALL_ROWS);
    if (hasSprite(sprite) && drawSprite(ctx, sprite, tx, ty, { frame: night ? 1 : 0 })) continue;
    const a = isoPoint(x, WALL_ROWS);
    const b = isoPoint(x + 1, WALL_ROWS);
    poly(ctx, [a, b, [b[0], b[1] - WALL_H], [a[0], a[1] - WALL_H]], x % 2 === 0 ? WALL.left : '#e2d3b8');
    if (isWindow(x)) {
      poly(ctx, [[a[0] + 3, a[1] - 30], [b[0] - 3, b[1] - 30], [b[0] - 3, b[1] - 12], [a[0] + 3, a[1] - 12]], night ? '#1c2448' : '#8fcdee');
    }
  }
  for (let y = WALL_ROWS; y < ROWS - 1; y++) {
    const [tx, ty] = isoPoint(1, y);
    if (hasSprite('iso-wall-y') && drawSprite(ctx, 'iso-wall-y', tx, ty)) continue;
    const a = isoPoint(1, y);
    const b = isoPoint(1, y + 1);
    poly(ctx, [a, b, [b[0], b[1] - WALL_H], [a[0], a[1] - WALL_H]], y % 2 === 0 ? WALL.right : '#cdbd9f');
  }
}

interface Item {
  readonly depth: number;
  draw(ctx: CanvasRenderingContext2D): void;
}

function furnitureItem(f: Furniture, w: WorldState): Item | null {
  if (f.kind === 'bossChair') return null;
  const { x, y, w: fw, h: fh } = f.rect;
  const depth = x + fw - 1 + y + fh - 1 + 0.9;
  const sprite = ISO_SPRITE[f.kind];
  return {
    depth,
    draw: (ctx) => {
      const [ax, ay] = isoPoint(x, y);
      if (sprite && hasSprite(sprite)) {
        const frame = f.kind === 'desk' ? deskFrame(f.desk ?? 0, w) : f.kind === 'cabinet' && w.cabinetBusy ? 1 : undefined;
        if (f.kind === 'cabinet') {
          for (let i = 0; i < f.rect.h; i += 2) {
            const [cx, cy] = isoPoint(x, y + i);
            drawSprite(ctx, sprite, cx, cy, { frame: i === 0 ? (frame ?? 0) : 0 });
          }
          return;
        }
        if (drawSprite(ctx, sprite, ax, ay, frame === undefined ? { t: w.t } : { frame })) return;
      }
      const block = BLOCKS[f.kind];
      if (!block) return;
      drawBox(ctx, x, y, fw, fh, block);
      if (f.kind === 'desk') drawMonitorBlock(ctx, f, w);
    },
  };
}

function deskFrame(index: number, w: WorldState): number {
  const mode = w.screens.get(index)?.mode ?? 'off';
  return mode === 'code' || mode === 'term' ? 2 : mode === 'off' ? 0 : 1;
}

function drawMonitorBlock(ctx: CanvasRenderingContext2D, f: Furniture, w: WorldState): void {
  const seat = DESKS[f.desk ?? 0]!.seat;
  const [mx, my] = isoPoint(seat.x + 0.5, f.rect.y + 0.3);
  const mode = w.screens.get(f.desk ?? 0)?.mode ?? 'off';
  ctx.fillStyle = '#1b1622';
  ctx.fillRect(mx - 7, my - 26, 14, 11);
  ctx.fillStyle = mode === 'code' ? '#3a5f8a' : mode === 'term' ? '#1f4a33' : mode === 'off' ? '#151320' : '#2b3b57';
  ctx.fillRect(mx - 6, my - 25, 12, 9);
  ctx.fillStyle = '#2a2633';
  ctx.fillRect(mx - 1, my - 15, 2, 3);
}

function chairItem(x: number, y: number, back: boolean): Item {
  return {
    depth: x + y + (back ? 0.6 : 0.2),
    draw: (ctx) => {
      const [ax, ay] = isoPoint(x, y);
      if (hasSprite('iso-chair') && drawSprite(ctx, 'iso-chair', ax, ay, { frame: back ? 0 : 1 })) return;
      const [cx, cy] = isoPoint(x + 0.5, y + 0.5);
      ctx.fillStyle = '#1b1622';
      ctx.fillRect(cx - 6, cy - 13, 12, 9);
      ctx.fillStyle = '#3b5fa0';
      ctx.fillRect(cx - 5, cy - 12, 10, 7);
    },
  };
}

function dividerItems(): Item[] {
  const items: Item[] = [];
  for (let y = WALL_ROWS; y < ROWS - 1; y++) {
    if (ANNEX_DOOR_ROWS.includes(y)) continue;
    items.push({ depth: MAIN_COLS - 1 + y + 0.95, draw: (ctx) => drawBox(ctx, MAIN_COLS - 1 + 0.3, y, 0.4, 1, { ...WALL, height: 34 }) });
  }
  return items;
}

type IsoView = 'se' | 'ne';

/** Where the code-drawn face sits on the "se" sprites: 6 px up from the top-down face rows... */
const FACE_DY = -6;
/** ...plus the per-frame body bob from the iso people sheet. */
const FACE_BOB: Readonly<Record<string, readonly number[]>> = {
  'iso-person-idle-se': [0, 1],
  'iso-person-walk-se': [1, 0, 1, 0],
  'iso-person-sit-idle-se': [3, 4],
  'iso-person-raise-hand-se': [0, 0],
  'iso-person-cheer-se': [1, -1, 0],
  'iso-person-carry-se': [1, 0, 1, 0],
  'iso-person-phone-se': [0, 0],
  'iso-person-think-se': [0, 0],
};

function timedFrame(name: string, now: number): number {
  const s = SPRITES.get(name);
  const n = s?.frames.length ?? 1;
  return s?.fps ? Math.floor((now / 1000) * s.fps) % n : 0;
}

function isoFacing(p: Pose): { view: IsoView; flip: boolean } {
  switch (p.dir) {
    case 'up':
      return { view: 'ne', flip: false };
    case 'left':
      return { view: 'ne', flip: true };
    case 'down':
      return { view: 'se', flip: true };
    default:
      return { view: 'se', flip: false };
  }
}

function isoBodyName(p: Pose, view: IsoView): string {
  if (p.moving) return (p.arms === 'box' || p.arms === 'hold') && view === 'se' ? 'iso-person-carry-se' : `iso-person-walk-${view}`;
  if (p.seated) return p.dir === 'up' ? 'iso-person-sit-type-ne' : 'iso-person-sit-idle-se';
  const byArms: Partial<Record<string, string>> = {
    raise: 'iso-person-raise-hand-se',
    cheer: 'iso-person-cheer-se',
    phone: 'iso-person-phone-se',
    chin: 'iso-person-think-se',
    facepalm: 'iso-person-think-se',
  };
  return (view === 'se' && byArms[p.arms]) || `iso-person-idle-${view}`;
}

/** Draw a person at the iso position of their feet. Falls back to the top-down sprite sheet. */
export function drawIsoPerson(ctx: CanvasRenderingContext2D, c: Character, p: Pose, now: number, drawFallback: (x: number, y: number) => void): void {
  const [x, y] = projectWorld(c.x, c.y);
  ctx.fillStyle = 'rgba(20,14,30,0.28)';
  ctx.fillRect(Math.round(x) - 6, Math.round(y) - 1, 12, 3);
  const { view, flip } = isoFacing(p);
  const name = isoBodyName(p, view);
  const recolor: Recolor = personRecolor(c.palette as Palette);
  if (!hasSprite(name)) {
    drawFallback(x, y);
    return;
  }
  const lift = p.moving ? 0 : p.lift;
  const frame = p.moving ? p.step % Math.max(1, frameCount(name)) : timedFrame(name, now);
  drawSprite(ctx, name, x, y - lift, { frame, flip, recolor, recolorKey: c.sid });
  if (view === 'se' && !p.headDown) {
    const bob = FACE_BOB[name]?.[frame] ?? 0;
    for (const [fx, fy, w, h, color] of frontFace(p.face ?? 'neutral', p.blink, 0)) {
      const ox = flip ? -(fx + 1) - w : fx + 1;
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x) + ox, Math.round(y) - lift + fy + FACE_DY + bob, w, h);
    }
  }
}

export interface IsoScene {
  readonly people: readonly { readonly c: Character; readonly pose: Pose }[];
  readonly now: number;
  drawPerson(ctx: CanvasRenderingContext2D, c: Character, pose: Pose, x: number, y: number): void;
}

/** Render the whole office in isometric into `ctx` (an ISO_W x ISO_H canvas). */
export function drawIsoWorld(ctx: CanvasRenderingContext2D, w: WorldState, scene: IsoScene, cols = COLS): void {
  ctx.fillStyle = '#14111b';
  ctx.fillRect(0, 0, ISO_W, ISO_H);
  drawFloor(ctx, cols);
  drawWalls(ctx, isNight(w.hour), cols);
  const items: Item[] = [
    ...FURNITURE.filter((f) => f.rect.x < cols).map((f) => furnitureItem(f, w)).filter((i): i is Item => i !== null),
    ...DESKS.map((d) => chairItem(d.seat.x, d.seat.y, true)),
    ...[...MEETING_SEATS, ...ANNEX_SEATS].filter((s) => s.x < cols).map((s) => chairItem(s.x, s.y, s.face === 'up')),
    ...dividerItems(),
    {
      depth: BOSS_SEAT.x + BOSS_SEAT.y + 0.8,
      draw: (g: CanvasRenderingContext2D) => {
        const [x, y] = isoPoint(BOSS_SEAT.x + 0.5, BOSS_SEAT.y + 0.5);
        const pose: Pose = { dir: w.bossLook === 'left' ? 'left' : 'down', step: 0, seated: true, arms: 'down', frame: 0, headDown: false, lift: 0, blink: w.t % 4000 < 150 };
        if (hasSprite('iso-person-sit-idle-se')) {
          drawSprite(g, 'iso-person-sit-idle-se', x, y, { t: w.t, flip: true, recolor: personRecolor(BOSS_PALETTE), recolorKey: 'boss' });
        } else {
          drawBody(g, x, y, pose, BOSS_PALETTE, { key: 'boss', t: w.t, badge: null });
        }
      },
    },
    ...scene.people.map(({ c, pose }) => ({
      depth: c.x / TILE + (c.y - 6) / TILE,
      draw: (g: CanvasRenderingContext2D) => drawIsoPerson(g, c, pose, scene.now, (x, y) => scene.drawPerson(g, c, pose, x, y)),
    })),
  ];
  items.sort((a, b) => a.depth - b.depth).forEach((i) => i.draw(ctx));
  if (isNight(w.hour)) {
    ctx.fillStyle = 'rgba(14,16,44,0.42)';
    ctx.fillRect(0, 0, ISO_W, ISO_H);
  }
}
