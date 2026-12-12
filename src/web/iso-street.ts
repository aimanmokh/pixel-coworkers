import { drawSprite, hasSprite } from './atlas';
import { groundPoint, type Item } from './iso-proj';
import { BIKE_RACKS, hedgeGap, HEDGE_Y, inFrontOfBuilding, LAMPS, SHELTER, SIGN, STREET_PROPS, streetDepth, STRIP_Y, TREES } from './street-layout';

/**
 * Street furniture and trees as sortable items, in the same outlined style as the furniture. Every
 * street item sorts by where it stands (foot y, then x), so a lamp behind a bus is never drawn on
 * its roof. Items in front of the building are drawn after it; the rest before.
 */

export interface StreetItem extends Item {
  /** Drawn after the office (it stands in front of the building on screen). */
  readonly front: boolean;
}

function at(name: string, x: number, y: number, w: number, h: number, opts: { frame?: number; t?: number } = {}): StreetItem {
  return {
    depth: streetDepth(x, y, w, h),
    front: inFrontOfBuilding(x, y),
    draw: (ctx) => void (hasSprite(name) && drawSprite(ctx, name, ...groundPoint(x, y), opts)),
  };
}

/** Trees follow the season: blossom in spring, bare in winter (northern hemisphere). */
function treeVariant(x: number, y: number, month: number): string {
  if ((month === 11 || month <= 1) && (x + y) % 3 === 0) return 'iso-tree-bare';
  if (month >= 2 && month <= 4 && (x + y) % 2 === 0) return 'iso-tree-blossom';
  return Math.abs(x + y) % 2 === 1 ? 'iso-tree-b' : 'iso-tree';
}

/** Hedge frames: 0 middle, 1 start cap (closed -x end), 2 end cap (closed +x end). */
function hedgeFrame(x: number): number {
  if (hedgeGap(x + 1)) return 2;
  return hedgeGap(x - 1) ? 1 : 0;
}

function hedgeItems(): StreetItem[] {
  const items: StreetItem[] = [];
  for (let x = -24; x <= 64; x++) if (!hedgeGap(x)) items.push(at('iso-hedge', x, HEDGE_Y, 1, 1, { frame: hedgeFrame(x) }));
  return items;
}

/** Rack stands by the entrance: frame 1 holds a parked bike (one per lead in today, earliest first). */
function rackItems(bikes: number): StreetItem[] {
  return BIKE_RACKS.map((x, i) => at('iso-bike-rack', x, STRIP_Y, 1, 1, { frame: i < bikes ? 1 : 0 }));
}

/** Lamps, trees (with their pits), the shelter, bins, bike racks and the far hedge. Same assets by day and night. */
export function streetItems(night: boolean, t: number, month = new Date().getMonth()): StreetItem[] {
  return [
    ...LAMPS.map(([x, y]) => at('iso-streetlamp', x, y, 1, 1, { frame: night ? 1 : 0 })),
    ...TREES.flatMap((tr) => [
      ...(tr.pit ? [{ ...at('iso-tree-pit', tr.x, tr.y, 1, 1), depth: streetDepth(tr.x, tr.y, 1, 1) - 0.5 }] : []),
      at(treeVariant(tr.x, tr.y, month), tr.x, tr.y, 1, 1, { t }),
    ]),
    at('iso-bus-stop', SHELTER.x, SHELTER.y, SHELTER.w, SHELTER.h, { frame: 0 }),
    at('iso-sign', SIGN.x, SIGN.y, 1, 1),
    ...STREET_PROPS.map(([name, x, y, frame]) => at(name, x, y, 1, 1, { frame })),
    ...rackItems(1),
    ...hedgeItems(),
  ];
}

const POOL_STEPS: readonly (readonly [radius: number, alpha: number])[] = [[2.2, 0.12], [1.5, 0.14], [0.8, 0.16]];

/**
 * Sodium light under each lamp head at night: stepped 2:1 ellipses on the ground plane (no smooth
 * gradient), drawn with the ground, so they never land on a roof. The head hangs over the road,
 * about a tile out from the pole along +y.
 */
export function drawLampPools(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y] of LAMPS) {
    const [cx, cy] = groundPoint(x + 0.5, y + 1.4);
    for (const [r, a] of POOL_STEPS) {
      ctx.fillStyle = `rgba(255,204,122,${a})`;
      const rx = Math.round(r * 16 * Math.SQRT2);
      const ry = Math.round(rx / 2);
      for (let dy = -ry; dy <= ry; dy++) {
        const half = Math.round(rx * Math.sqrt(1 - (dy / ry) ** 2));
        ctx.fillRect(Math.round(cx) - half, Math.round(cy) + dy, half * 2, 1);
      }
    }
  }
  ctx.restore();
}

/** At night the lamp heads are redrawn over the dark tint, clipped to the head so the pole never lands on anything. */
export function drawLampHeads(ctx: CanvasRenderingContext2D): void {
  if (!hasSprite('iso-streetlamp')) return;
  for (const [x, y] of LAMPS) {
    const [gx, gy] = groundPoint(x, y);
    ctx.save();
    ctx.beginPath();
    ctx.rect(gx - 20, gy - 140, 40, 24);
    ctx.clip();
    drawSprite(ctx, 'iso-streetlamp', gx, gy, { frame: 1 });
    ctx.restore();
  }
}
