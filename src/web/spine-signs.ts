import { drawBaked, type Bounds } from './baked';
import { firstRoomOfType } from '../core/room-types';
import type { FloorPlan } from '../core/floorplan';
import { isoPoint, poly, type Item } from './iso-proj';
import { TINY_ADVANCE, tinyStepped, tinyWidth } from './tiny-font';

/**
 * Direction signs hung across the spine (ENG-14): at each pair of doors off it, a plate over the
 * walk names the rooms either side, an arrow toward each. Read from the plan's doorways, so a new
 * layout signs itself. Pixel font, like every sign but the whiteboard.
 */

export interface SpineSign {
  /** The row the plate hangs over (the first tile of its door frames). */
  readonly y: number;
  /** The room through the left (low-x) wall, and through the right wall. */
  readonly left: string | null;
  readonly right: string | null;
}

/** Short names that fit a 2.8 m plate. */
const SHORT: Readonly<Record<string, string>> = { Engineering: 'ENG', Library: 'LIB', Canteen: 'CAFE', Boardroom: 'BOARD', Studio: 'STUDIO', Boss: 'BOSS', Archive: 'ARCHIVE' };

const roomAt = (plan: FloorPlan, x: number, y: number): string | null => plan.rooms.find((r) => x >= r.rect.x && x < r.rect.x + r.rect.w && y >= r.rect.y && y < r.rect.y + r.rect.h)?.name ?? null;

/** The corridor running front to back (signs hang across it); a corridor running across has none. */
function spineOf(plan: FloorPlan): FloorPlan['rooms'][number]['rect'] | undefined {
  const spine = firstRoomOfType(plan, 'corridor')?.rect;
  return spine && spine.h > spine.w ? spine : undefined;
}

/** One sign per door row along the spine, back to front. */
export function spineSigns(plan: FloorPlan): SpineSign[] {
  const spine = spineOf(plan);
  if (!spine) return [];
  const [lx, rx] = [spine.x - 1, spine.x + spine.w];
  const doorRows = plan.doorways.filter((d) => (d.x === lx || d.x === rx) && !plan.doorways.some((o) => o.x === d.x && o.y === d.y - 1));
  const rows = [...new Set(doorRows.map((d) => d.y))].sort((a, b) => a - b);
  return rows.map((y) => {
    const door = (x: number): string | null => (doorRows.some((d) => d.x === x && d.y === y) ? roomAt(plan, x === lx ? x - 1 : x + 1, y) : null);
    const [left, right] = [door(lx), door(rx)];
    const room = signRoom(spine.w, left !== null && right !== null);
    return { y, left: short(left, room), right: short(right, room) };
  });
}

/** Letters one side of a plate has room for (an arrow takes one): half the plate when both sides are named. */
function signRoom(spineW: number, paired: boolean): number {
  const px = ((spineW + 0.8) * 16) / (paired ? 2 : 1);
  return Math.max(4, Math.floor(px / TINY_ADVANCE) - 1);
}

/** A known room's short name; else its name, or its first word, or that word cut with a full stop: never a word cut silently. */
function short(name: string | null, room: number): string | null {
  if (!name) return null;
  const known = SHORT[name];
  if (known) return known;
  const words = name.toUpperCase().split(/[^A-Z0-9&]+/).filter((w) => w.length > 0);
  const whole = words.join(' ');
  if (whole.length <= room) return whole;
  const first = words[0] ?? '';
  return first.length <= room ? first : `${first.slice(0, room - 1)}.`;
}

const PLATE_LOW = 39;
const PLATE_HIGH = 47;
const ROD_TOP = 53;
const PLATE = '#2f3a4a';
const INK = '#fbf6ee';

/** The signs as items hung over the spine at door height plus a little, so people pass under them. */
export function spineSignItems(plan: FloorPlan): Item[] {
  const spine = spineOf(plan);
  if (!spine) return [];
  const [x0, x1] = [spine.x - 0.4, spine.x + spine.w + 0.4];
  return spineSigns(plan).map((s) => {
    const y = s.y + 0.5;
    const bounds = signBounds(x0, x1, y);
    return { depth: x1 + y, box: [x0, y - 0.05, x1, y + 0.05] as const, draw: (ctx) => drawBaked(ctx, `spine|${s.left}|${s.right}`, bounds, (g) => drawSign(g, s, x0, x1, y)) };
  });
}

/** Everything a sign paints: its rods up to the ceiling, its plate, the arrowheads past either end. */
function signBounds(x0: number, x1: number, y: number): Bounds {
  const [a, b] = [isoPoint(x0, y), isoPoint(x1, y)];
  return { x0: a[0] - 6, y0: Math.min(a[1], b[1]) - ROD_TOP - 6, x1: b[0] + 6, y1: Math.max(a[1], b[1]) - PLATE_LOW + 8 };
}

function drawSign(ctx: CanvasRenderingContext2D, s: SpineSign, x0: number, x1: number, y: number): void {
  const at = (x: number, h: number): [number, number] => {
    const [px, py] = isoPoint(x, y);
    return [Math.round(px), Math.round(py) - h];
  };
  for (const x of [x0 + 0.3, x1 - 0.3]) poly(ctx, [at(x, PLATE_HIGH), at(x + 0.05, PLATE_HIGH), at(x + 0.05, ROD_TOP), at(x, ROD_TOP)], '#8e98a5', false);
  poly(ctx, [at(x0, PLATE_LOW), at(x1, PLATE_LOW), at(x1, PLATE_HIGH), at(x0, PLATE_HIGH)], PLATE);
  ctx.fillStyle = INK;
  if (s.left) write(ctx, `<${s.left}`, at(x0 + 0.1, PLATE_HIGH - 2));
  if (s.right) write(ctx, `${s.right}>`, at(x1 - 0.1 - (tinyWidth(`${s.right}>`) + 1) / 16, PLATE_HIGH - 2));
}

/** Text stepped along the plate's slope; '<' and '>' are drawn as small arrowheads. */
function write(ctx: CanvasRenderingContext2D, text: string, [ox, oy]: [number, number]): void {
  for (const [x, y] of tinyStepped(text, 1)) ctx.fillRect(ox + x, oy + y, 1, 1);
  [...text].forEach((ch, i) => {
    if (ch !== '<' && ch !== '>') return;
    const cx = ox + i * 4;
    const cy = oy + Math.floor((i * 4) / 2);
    for (let r = 0; r < 5; r++) {
      const reach = 2 - Math.abs(r - 2);
      const x = ch === '<' ? cx + 2 - reach : cx + reach;
      ctx.fillRect(x, cy + r, 1, 1);
    }
  });
}
