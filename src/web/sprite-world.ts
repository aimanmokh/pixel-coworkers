import { ANNEX, COLS, DESKS, ROWS, TILE, WALL_ROWS, WINDOWS, type Furniture } from '../core/office';
import { drawSprite, hasSprite } from './atlas';
import { hashString } from './person';
import { isNight, type WorldState } from './world';

/**
 * The office drawn with the pixel-art library. Each function returns false
 * when it cannot draw with sprites, so the code-drawn fallback takes over.
 */

const px = (n: number): number => n * TILE;
const bottom = (f: Furniture): number => px(f.rect.y + f.rect.h) - 1;
const centre = (f: Furniture): number => px(f.rect.x) + px(f.rect.w) / 2;
const PLANTS = ['plant-bush', 'plant-snake', 'plant-tall'] as const;

const inRect = (x: number, y: number, rx: number, ry: number, rw: number, rh: number): boolean =>
  x >= rx && x < rx + rw && y >= ry && y < ry + rh;

function floorAt(x: number, y: number): string {
  if (x >= ANNEX.x) return 'floor-carpet-project';
  if (inRect(x, y, 23, 2, 6, 6)) return 'floor-carpet-b';
  if (inRect(x, y, 6, 5, 15, 9)) return 'floor-carpet';
  return hashString(`${x},${y}`) % 5 === 0 ? 'floor-wood-b' : 'floor-wood';
}

export function drawSpriteFloor(ctx: CanvasRenderingContext2D): boolean {
  if (!hasSprite('floor-wood')) return false;
  for (let y = WALL_ROWS; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawSprite(ctx, floorAt(x, y), px(x) + 8, px(y + 1));
  }
  return true;
}

export function drawSpriteWall(ctx: CanvasRenderingContext2D, w: WorldState): boolean {
  if (!hasSprite('wall')) return false;
  for (let x = 0; x < COLS; x++) drawSprite(ctx, x % 4 === 3 ? 'wall-b' : 'wall', px(x) + 8, px(WALL_ROWS));
  const night = isNight(w.hour);
  for (const r of WINDOWS) {
    drawSprite(ctx, night ? 'window-night' : 'window-day', px(r.x) + px(r.w) / 2, 29, { t: w.t });
  }
  drawSprite(ctx, 'wall-clock-ticking', px(6) + 8, 22, { frame: Math.floor(Date.now() / 15_000) % 4 });
  drawSprite(ctx, 'frame-team', px(ANNEX.x + 3) + 8, 24);
  drawSprite(ctx, 'frame-landscape', px(ANNEX.x + 7) + 8, 24);
  drawSprite(ctx, 'wall-shelf', px(ANNEX.x + 11), 22);
  return true;
}

function deskScreen(index: number, w: WorldState): string {
  const s = w.screens.get(index);
  switch (s?.mode) {
    case 'boot':
      return 'monitor-boot';
    case 'code':
      return 'monitor-on';
    case 'term':
      return 'monitor-terminal';
    case 'idle':
      return 'monitor';
    default:
      return 'monitor-off';
  }
}

function drawDesk(ctx: CanvasRenderingContext2D, f: Furniture, w: WorldState): void {
  const index = f.desk ?? 0;
  const bx = centre(f);
  const by = bottom(f);
  drawSprite(ctx, 'desk', bx, by);
  const seat = DESKS[index]!.seat;
  const mx = px(seat.x) + 8;
  drawSprite(ctx, deskScreen(index, w), mx, by - 17, { t: w.t });
  drawSprite(ctx, 'keyboard', mx, by - 13);
  drawSprite(ctx, 'desk-lamp', bx - 17, by - 15, { frame: isNight(w.hour) && w.busyDesks.has(index) ? 1 : 0 });
  const balls = Math.min(6, w.deskPapers.get(index) ?? 0);
  for (let i = 0; i < balls; i++) {
    ctx.fillStyle = '#1b1622';
    ctx.fillRect(bx + 4 + (i % 3) * 3 - 1, by - 22 + Math.floor(i / 3) * 3 - 1, 4, 4);
    ctx.fillStyle = i % 2 === 0 ? '#f4efe1' : '#dcd5c3';
    ctx.fillRect(bx + 4 + (i % 3) * 3, by - 22 + Math.floor(i / 3) * 3, 2, 2);
  }
  if (w.notes.has(index)) drawSprite(ctx, 'paper-stack', bx - 9, by - 13);
}

/** Draw a piece of furniture from the sprite library; false means "use the code-drawn version". */
export function drawSpriteFurniture(ctx: CanvasRenderingContext2D, f: Furniture, w: WorldState): boolean {
  if (!hasSprite('desk')) return false;
  const bx = centre(f);
  const by = bottom(f);
  switch (f.kind) {
    case 'desk':
      drawDesk(ctx, f, w);
      return true;
    case 'plant':
      return drawSprite(ctx, PLANTS[hashString(`${f.rect.x},${f.rect.y}`) % PLANTS.length]!, bx, by, { t: w.t + f.rect.x * 300 });
    case 'cabinet':
      drawSprite(ctx, 'cabinet-tall', bx, px(f.rect.y + 2) - 1, { frame: w.cabinetBusy ? 1 : 0 });
      return drawSprite(ctx, 'cabinet-tall', bx, by);
    case 'rack':
      return drawSprite(ctx, 'server-rack', bx, by, { t: w.t * (w.terminalBusy || w.serversUp > 0 ? 2 : 1) });
    case 'bossDesk':
      drawSprite(ctx, 'boss-desk', bx, by);
      for (let i = 0; i < Math.min(8, w.bossPapers); i++) {
        ctx.fillStyle = '#1b1622';
        ctx.fillRect(bx + 8, by - 18 - i, 9, 3);
        ctx.fillStyle = i % 3 === 2 ? '#e9e1cc' : '#f4efe1';
        ctx.fillRect(bx + 9, by - 18 - i, 7, 2);
      }
      return true;
    case 'table':
      return drawSprite(ctx, 'meeting-table', bx, by);
    case 'bench':
      for (const offset of [32, 88, 144]) drawSprite(ctx, 'bench-table', px(f.rect.x) + offset, by);
      return true;
    case 'kiosk':
      return drawSprite(ctx, 'kiosk', bx, by, w.kioskBusy ? { t: w.t } : { frame: 0 });
    case 'printer':
      return drawSprite(ctx, 'printer', bx, by, w.printBusy ? { t: w.t } : { frame: 0 });
    case 'easel':
      drawSprite(ctx, 'easel', bx, by);
      if (w.studioBusy) {
        const strokes = 3 + (Math.floor(w.t / 700) % 6);
        const colors = ['#e4574e', '#3f8fd8', '#f2c14e', '#4fb477', '#9b6bd6'];
        for (let i = 0; i < strokes; i++) {
          ctx.fillStyle = colors[i % colors.length]!;
          ctx.fillRect(bx - 11 + ((i * 6) % 20), by - 29 + ((i * 5) % 14), 4 + (i % 3), 2);
        }
      }
      return true;
    case 'coatrack':
      drawSprite(ctx, 'coat-rack', bx, by);
      w.coats.slice(0, 4).forEach((color, i) => {
        const cx = bx - 7 + (i % 2) * 9;
        const cy = by - 26 + Math.floor(i / 2) * 9;
        ctx.fillStyle = '#1b1622';
        ctx.fillRect(cx - 1, cy - 1, 7, 11);
        ctx.fillStyle = color;
        ctx.fillRect(cx, cy, 5, 9);
      });
      return true;
    case 'coffee':
      drawSprite(ctx, 'kitchen-counter', bx, by);
      drawSprite(ctx, w.coffeeBusy ? 'coffee-machine-brew' : 'coffee-machine', bx + 14, by - 20, { t: w.t });
      drawSprite(ctx, 'kettle', bx - 18, by - 20, w.coffeeBusy ? { t: w.t } : { frame: 0 });
      return true;
    default:
      return false;
  }
}

/** Meeting and project-room chairs from the library (front view behind people facing down, back view in front of those facing up). */
export function chairSprite(face: string): string | null {
  if (face === 'down') return hasSprite('office-chair-front') ? 'office-chair-front' : null;
  if (face === 'up') return hasSprite('office-chair-back') ? 'office-chair-back' : null;
  return null;
}
