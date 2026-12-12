import type { FloorPlan } from '../core/floorplan';
import type { Furniture, Room } from '../core/office';
import { drawSprite, hasSprite, type Recolor } from './atlas';
import { binsFrame, coffeeFrame, inBloom, isLunch, microwaveOn, OUT_OF_BLOOM, parasolOpen, planterFrame, tableFrame, vendingFrame } from './canteen-life';
import { isoPoint, type Item } from './iso-proj';
import { shownPlan } from './shown-plan';
import type { Weather } from './weather';
import type { WorldState } from './world';

/**
 * How the canteen's and terrace's props show what is going on: the coffee machine brewing, the
 * fridge opening for the milk, trays at lunch, bins filling, the parasol up or furled, snow on the
 * planters, mugs left on the counter. Each reads the world state; nothing here moves people.
 */

const roomAt = (x: number, y: number): Room | undefined =>
  shownPlan().rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h));

const inCanteen = (f: Furniture): boolean => /canteen|cafe|café|kitchen/i.test(roomAt(f.rect.x, f.rect.y)?.name ?? '');

/** Someone sits on a bench of this canteen table (the row just behind or in front of it). */
function tableOccupied(f: Furniture, w: WorldState): boolean {
  for (let x = f.rect.x; x < f.rect.x + f.rect.w; x++) {
    if (w.snackSeated.has(`${x},${f.rect.y - 1}`) || w.snackSeated.has(`${x},${f.rect.y + f.rect.h}`)) return true;
  }
  return false;
}

/** The frame a canteen or terrace prop shows, or null when the piece is not one of these. */
export function canteenFrame(f: Furniture, w: WorldState, weather: () => Weather): number | null {
  switch (f.kind) {
    case 'coffee':
      return coffeeFrame(w.coffeeBusy, w.t);
    case 'fridge':
      return w.canteen.fridgeOpen ? 1 : 0;
    case 'vending':
      return vendingFrame(w.t);
    case 'canteenTable':
      return tableFrame(f.rect.x, f.rect.y, isLunch(w.hour), tableOccupied(f, w));
    case 'recycleBins':
      return binsFrame(inCanteen(f), w.canteen.binsFull);
    case 'planter':
      return planterFrame(f.rect.x, f.rect.y, weather() === 'snow');
    default:
      return null;
  }
}

/** A recolour for a prop this season: planters flower only from spring to the end of summer. */
export function canteenRecolor(f: Furniture, month: number): { recolor: Recolor; recolorKey: string } | undefined {
  if (f.kind !== 'planter' || inBloom(month)) return undefined;
  return { recolor: OUT_OF_BLOOM, recolorKey: 'out-of-bloom' };
}

/** Where mugs left behind stand on the counter, relative to its anchor: on the free worktop left of the sink, in the order they pile up. */
const MUG_SPOTS: ReadonlyArray<readonly [number, number]> = [
  [23, -2],
  [27, 0],
  [30, -3],
  [32, 1],
];

/** The fridge's top, relative to its anchor (north corner): where the microwave stands. */
const FRIDGE_TOP: readonly [number, number] = [0, -30];

/**
 * What stands on a canteen piece and shows the day: mugs left on the coffee counter after people's
 * breaks (cleared overnight), drawn back to front; the microwave on the fridge, running at lunch.
 */
export function drawPropExtras(ctx: CanvasRenderingContext2D, f: Furniture, w: WorldState, ax: number, ay: number): void {
  if (f.kind === 'coffee' && hasSprite('iso-mug-left')) {
    const left = [...MUG_SPOTS.slice(0, w.canteen.mugs)].sort((a, b) => a[1] - b[1]);
    for (const [dx, dy] of left) drawSprite(ctx, 'iso-mug-left', ax + dx, ay + dy);
  }
  if (f.kind === 'fridge' && inCanteen(f) && hasSprite('iso-microwave')) {
    const running = microwaveOn(w.hour, w.snackSeated.size, w.coffeeBusy, w.t);
    drawSprite(ctx, 'iso-microwave', ax + FRIDGE_TOP[0], ay + FRIDGE_TOP[1], { frame: running ? 1 : 0 });
  }
}

/** The parasol over a bistro table: open in the day, furled at night, snow on its tip when it snows. Drawn over the people round it. */
export function parasolItems(f: Furniture, w: WorldState, weather: () => Weather): Item[] {
  if (f.kind !== 'bistroTable' || !hasSprite('iso-parasol')) return [];
  const { x, y } = f.rect;
  if (roomAt(x, y)?.outdoor !== true || underPergola(x, y)) return [];
  const sky = weather();
  const frame = parasolOpen(w.hour, sky) ? 1 : sky === 'snow' ? 2 : 0;
  // After the pergola roof: the parasol stands in front of its front beam, over the chairs and sitters round the table.
  return [{ depth: x + y + 30, draw: (ctx) => void drawSprite(ctx, 'iso-parasol', ...isoPoint(x, y), { frame }) }];
}

/** Tables in the pergola's shade need no parasol. */
function underPergola(x: number, y: number): boolean {
  return shownPlan().furniture.some((p) => p.kind === 'pergola' && x >= p.rect.x && x < p.rect.x + p.rect.w && y >= p.rect.y && y < p.rect.y + p.rect.h);
}

/** How far a canteen bench (and whoever sits on it) is drawn toward its table, so the seat tucks under the table's edge. */
export const BENCH_TUCK = 0.2;

/** The draw offset along y (tiles) for a bench row at (x, y): toward the table it serves, or 0 if it is not a bench row. */
export function benchNudge(plan: FloorPlan, x: number, y: number): number {
  for (const f of plan.furniture) {
    if (f.kind !== 'canteenTable' || x < f.rect.x || x >= f.rect.x + f.rect.w) continue;
    if (y === f.rect.y - 1) return BENCH_TUCK;
    if (y === f.rect.y + f.rect.h) return -BENCH_TUCK;
  }
  return 0;
}
