import { drawInteriorGlow, interiorPools } from './interior-light';
import { roomTypeAt } from '../core/room-types';
import type { FloorPlan } from '../core/floorplan';
import type { Face } from '../core/mood';
import { WALL_ROWS, type Furniture } from '../core/office';
import { drawSprite, hasSprite } from './atlas';
import { QUIET_BACKROOMS, type BackroomsState } from './backrooms-state';
import { isoPoint } from './iso-proj';
import type { Arms } from './person';
import { isNight, type WorldState } from './world';

/**
 * How the back rooms' pieces look (Library, Archive, Boss): which way an armchair turns, the
 * leather of the library's club chairs, and each room's own rug. Pure choices from the plan, so
 * the drawing code only spreads them into drawSprite.
 */

export interface Look {
  readonly name?: string;
  readonly flip?: boolean;
  readonly recolor?: Readonly<Record<string, string>>;
  readonly recolorKey?: string;
}

/** The room a tile is in (first match wins, as the floor is painted). */
export function roomNameAt(plan: FloorPlan, x: number, y: number): string {
  return plan.rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h))?.name ?? '';
}

/** Oxblood leather for the library's club chairs (the teal ones vanish on the forest carpet). */
const LEATHER = { A: '#a0563f', B: '#7e3f2e', C: '#5f2e22' } as const;

/** An armchair faces +y (the drawing) unless a coffee table stands on its +x side: then it turns to face it. */
export function armchairLook(f: Furniture, plan: FloorPlan): Look {
  const { x, y } = f.rect;
  const flip = plan.furniture.some((o) => o.kind === 'coffeeTable' && o.rect.x === x + 1 && y >= o.rect.y && y < o.rect.y + o.rect.h);
  const leather = roomTypeAt(plan, x, y) === 'library';
  return { ...(flip ? { flip } : {}), ...(leather ? { recolor: LEATHER, recolorKey: 'leather-armchair' } : {}) };
}

/** A burgundy runner for the boss: the oatmeal rug with its teal stripes dyed. */
const BURGUNDY = { B: '#8e3b3b', C: '#6a2a2a' } as const;

/** Each room its own rug, so no two rooms share one; other rooms keep the old alternation. */
export function rugLook(f: Furniture, plan: FloorPlan, has: (name: string) => boolean): Look {
  const room = roomTypeAt(plan, f.rect.x, f.rect.y);
  const pick = (name: string, more: Look = {}): Look => (has(name) ? { name, ...more } : { name: 'iso-rug' });
  if (room === 'library') return pick('iso-rug-3');
  if (room === 'boss') return pick('iso-rug-2', { recolor: BURGUNDY, recolorKey: 'boss-rug' });
  if (room === 'lobby') return f.rect.h > f.rect.w && has('iso-rug-lobby-y') ? { name: 'iso-rug-lobby-y' } : pick('iso-rug-2');
  if (room === 'lounge') return { name: 'iso-rug' };
  return (f.rect.x + f.rect.y) % 2 === 0 ? { name: 'iso-rug' } : pick('iso-rug-2');
}

/* ------------------------------------------------------------------ touches that follow the agents */

const backroomsOf = (w: WorldState): BackroomsState => w.backrooms ?? QUIET_BACKROOMS;

/** Is any seat of this study desk taken? Then its lamp is on. */
const studyLit = (f: Furniture, w: WorldState): boolean =>
  Array.from({ length: f.rect.w }, (_, i) => `${f.rect.x + i},${f.rect.y + 1}`).some((k) => backroomsOf(w).litSeats.has(k));

/** The check-out lamp burns while someone archives (a compaction), and all night. */
const checkoutLit = (w: WorldState): boolean => backroomsOf(w).archiveBusy || isNight(w.hour);

/** Book piles on the nook table: one book, three, five. */
export function bookFrame(read: number): number | null {
  if (read <= 0) return null;
  return read <= 3 ? 0 : read <= 8 ? 1 : 2;
}

/**
 * Where the nth extra archive box goes on the filing rows (one per compaction): first on the empty
 * unit of each row, then on top of the boxes already there. Unit offsets along the row, level 0 =
 * on the steel top, 1 = on a box.
 */
const BOX_SPOTS: readonly (readonly [unit: number, level: number])[] = [
  [1, 0],
  [3, 1],
  [2, 1],
  [1, 1],
];
export function archiveBoxSpots(count: number, rows: number): { row: number; unit: number; level: number }[] {
  const out: { row: number; unit: number; level: number }[] = [];
  for (let i = 0; i < Math.min(count, BOX_SPOTS.length * rows); i++) {
    const [unit, level] = BOX_SPOTS[Math.floor(i / rows)]!;
    out.push({ row: i % rows, unit, level });
  }
  return out;
}

/**
 * The tile point a box on filing unit `unit` of a row sits at: units step along the row's long side,
 * so a row turned end-on to the camera (long along y) stacks its boxes along y, on its own top (BACK-01).
 */
export function archiveUnitTile(r: { x: number; y: number; w: number; h: number }, unit: number): [number, number] {
  return r.h > r.w ? [r.x + 0.15, r.y + unit + 0.15] : [r.x + unit + 0.15, r.y + 0.15];
}

const ROW_TOP = 28;
/** Unfiled boxes on the check-out counter's free end: back, front, then a second layer (offsets from the desk anchor). */
const PILE: readonly (readonly [number, number])[] = [
  [35, -1],
  [27, 3],
  [35, -6],
  [27, -2],
];
const BOX_H = 8;

/** Extras drawn over a back-room piece right after it (desk props, boxes, lamps). */
export function drawBackroomProps(ctx: CanvasRenderingContext2D, f: Furniture, ax: number, ay: number, w: WorldState, plan: FloorPlan): void {
  const b = backroomsOf(w);
  const put = (name: string, x: number, y: number, frame: number): void => void (hasSprite(name) && drawSprite(ctx, name, x, y, { frame }));
  switch (f.kind) {
    case 'bossDesk':
      put('iso-intray', ax + 30, ay + 4, Math.min(4, w.bossPapers));
      if (b.waiting) put('iso-boss-phone-ring', ax, ay, Math.floor(w.t / 450) % 2);
      return;
    case 'studyDesk':
      if (studyLit(f, w)) put('iso-study-desk-glow', ax, ay, 0);
      return;
    case 'archive':
      if (checkoutLit(w)) put('iso-checkout-desk-glow', ax, ay, 0);
      PILE.slice(0, b.contextBoxes).forEach(([dx, dy], i) => {
        const sway = b.contextTeeter && i === b.contextBoxes - 1 ? (Math.floor(w.t / 260) % 2 === 0 ? -1 : 1) : 0;
        put('iso-archive-box', ax + dx + sway, ay + dy, 1);
      });
      return;
    case 'archiveRow': {
      const rows = plan.furniture.filter((o) => o.kind === 'archiveRow').sort((p, q) => p.rect.y - q.rect.y || p.rect.x - q.rect.x);
      const me = rows.indexOf(f);
      drawAisleShade(ctx, f.rect);
      for (const s of archiveBoxSpots(w.archived, rows.length).filter((s) => s.row === me)) {
        const [ux, uy] = isoPoint(...archiveUnitTile(f.rect, s.unit));
        const [nx, ny] = isoPoint(f.rect.x, f.rect.y);
        put('iso-archive-box', ax + ux - nx, ay + uy - ny - ROW_TOP - s.level * BOX_H, (s.unit + me) % 2);
      }
      return;
    }
    case 'coffeeTable': {
      const frame = roomTypeAt(plan, f.rect.x, f.rect.y) === 'library' ? bookFrame(b.booksRead) : null;
      if (frame !== null) put('iso-table-books', ax + 14, ay + 2, frame);
      return;
    }
    default:
      return;
  }
}

/** A darker strip of floor along a filing row's +x side, so the aisle between two rows reads as a gap (BACK-02). */
function drawAisleShade(ctx: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }): void {
  const along = r.h > r.w;
  const [x0, y0] = along ? [r.x + r.w, r.y] : [r.x, r.y + r.h];
  const [x1, y1] = along ? [x0 + AISLE_SHADE, r.y + r.h] : [r.x + r.w, y0 + AISLE_SHADE];
  const pts = [isoPoint(x0, y0), isoPoint(x1, y0), isoPoint(x1, y1), isoPoint(x0, y1)];
  ctx.save();
  ctx.fillStyle = '#2a223338';
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(Math.round(px), Math.round(py)) : ctx.lineTo(Math.round(px), Math.round(py))));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const AISLE_SHADE = 0.45;

/** Lit lamps and the ringing phone again over the night tint, so they glow instead of going grey. */
export function drawBackroomGlow(ctx: CanvasRenderingContext2D, plan: FloorPlan, w: WorldState): void {
  drawInteriorGlow(ctx, plan);
  for (const f of plan.furniture) {
    const [ax, ay] = isoPoint(f.rect.x, f.rect.y);
    if (f.kind === 'studyDesk' && studyLit(f, w)) drawSprite(ctx, 'iso-study-desk-glow', ax, ay);
    if (f.kind === 'archive' && checkoutLit(w)) drawSprite(ctx, 'iso-checkout-desk-glow', ax, ay);
    if (f.kind === 'bossDesk' && backroomsOf(w).waiting) drawSprite(ctx, 'iso-boss-phone-ring', ax, ay, { frame: Math.floor(w.t / 450) % 2 });
  }
}

/** Night pools from the back rooms' lamps (a lit study lamp, the check-out lamp, the boss's desk) and the interior's fittings (interior-light). */
export function backroomPools(plan: FloorPlan, w: WorldState): { x: number; y: number; r: number; colour: string; strength: number }[] {
  const pools: { x: number; y: number; r: number; colour: string; strength: number }[] = [...interiorPools(plan)];
  for (const f of plan.furniture) {
    const { x, y, w: fw } = f.rect;
    if (f.kind === 'studyDesk' && studyLit(f, w)) pools.push({ x: x + 0.5, y: y + 0.7, r: 1.2, colour: '#ffe2a8', strength: 0.34 });
    if (f.kind === 'archive' && checkoutLit(w)) pools.push({ x: x + 0.6, y: y + 0.7, r: 1.2, colour: '#ffcf8a', strength: 0.26 });
    if (f.kind === 'bossDesk') pools.push({ x: x + fw / 2, y: y + 0.6, r: 1.3, colour: '#ffcf8a', strength: 0.22 });
  }
  return pools;
}

/** Where something hangs on a tall wall: which wall, and the tile coordinate along it (x on the back wall, y on the left). */
export interface WallSpot {
  readonly side: 'back' | 'left';
  readonly t: number;
}

/**
 * The library's quiet plaque hangs above the books on a tall wall: over the middle of its bookshelf
 * when that stands against the back wall, else over a bookcase against the left wall.
 */
export function quietPlaqueSpot(plan: FloorPlan): WallSpot | null {
  const books = plan.furniture.filter((f) => (f.kind === 'shelf' || f.kind === 'bookcase') && roomTypeAt(plan, f.rect.x, f.rect.y) === 'library');
  const back = books.find((f) => f.kind === 'shelf' && f.rect.y === WALL_ROWS);
  if (back) return { side: 'back', t: back.rect.x + back.rect.w / 2 };
  const left = books.find((f) => f.rect.x === 1 && f.rect.w === 1);
  return left ? { side: 'left', t: left.rect.y + left.rect.h / 2 } : null;
}

/** The plaque glows when three or more people are in the library. */
export const quietPlaqueFrame = (w: WorldState): number => (backroomsOf(w).libraryCrowd >= 3 ? 1 : 0);

/** The boss's face and hands: a reaction to the last report, a raised hand at an interrupt. */
export function bossReaction(w: WorldState): { face?: Face; arms?: Arms } {
  const b = backroomsOf(w);
  return { ...(b.bossMood ? { face: b.bossMood } : {}), ...(b.bossHand ? { arms: 'raise' as const } : {}) };
}
