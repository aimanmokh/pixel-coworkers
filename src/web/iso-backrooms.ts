import type { FloorPlan } from '../core/floorplan';
import type { Furniture } from '../core/office';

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
  const leather = roomNameAt(plan, x, y) === 'Library';
  return { ...(flip ? { flip } : {}), ...(leather ? { recolor: LEATHER, recolorKey: 'leather-armchair' } : {}) };
}

/** A burgundy runner for the boss: the oatmeal rug with its teal stripes dyed. */
const BURGUNDY = { B: '#8e3b3b', C: '#6a2a2a' } as const;

/** Each room its own rug, so no two rooms share one; other rooms keep the old alternation. */
export function rugLook(f: Furniture, plan: FloorPlan, has: (name: string) => boolean): Look {
  const room = roomNameAt(plan, f.rect.x, f.rect.y);
  const pick = (name: string, more: Look = {}): Look => (has(name) ? { name, ...more } : { name: 'iso-rug' });
  if (room === 'Library') return pick('iso-rug-3');
  if (room === 'Boss') return pick('iso-rug-2', { recolor: BURGUNDY, recolorKey: 'boss-rug' });
  if (room === 'Lobby') return pick('iso-rug-2');
  if (room === 'Game lounge') return { name: 'iso-rug' };
  return (f.rect.x + f.rect.y) % 2 === 0 ? { name: 'iso-rug' } : pick('iso-rug-2');
}
