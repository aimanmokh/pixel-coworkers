import { FRAME, insideFloor } from '../core/building';
import type { FloorPlan } from '../core/floorplan';
import { WALL_ROWS, type Furniture, type FurnitureKind } from '../core/office';
import { fitPicture, isoPoint, ISO_H, ISO_W, tileAt } from './iso-proj';
import { pixelPoly, type Pt } from './iso-pixel';
import { runShadow, thresholdOf, type Run } from './iso-walls';

/**
 * Soft contact shadows, light from the top-left (ART_STYLE section 4): every piece of furniture and
 * every wall leaves a little shadow on the floor toward its lower right, people and the dog get a
 * small ellipse under their feet. Shadows are drawn solid into a layer and laid down once at a
 * fixed opacity, so where two overlap they do not darken twice.
 */

/** Hue-shifted shadows (report-colour.md): a violet multiply indoors, a deep blue one outdoors. */
export const SHADOW_INDOOR = '#6b5f8a';
export const SHADOW_OUTDOOR = '#2b3a5a';
const SHADOW_ALPHA = 0.42;
const THRESHOLD = SHADOW_INDOOR;

/** Pieces that stand on a small base (a pot, a pole): a round shadow instead of the whole footprint. */
const ROUND: ReadonlySet<FurnitureKind> = new Set(['plant', 'coatrack', 'floorLamp', 'cooler', 'easel', 'planter', 'bookstack']);
/** Pieces that cast no floor shadow of their own (glass, the pod, things that hang on walls). */
const NONE: ReadonlySet<FurnitureKind> = new Set(['glass', 'pod', 'whiteboard', 'bossChair', 'guestChair']);

type TilePoly = readonly (readonly [number, number])[];

/** A tile-space circle (an ellipse on screen) as an octagon. */
function disc(cx: number, cy: number, r: number): TilePoly {
  return Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
  });
}

/** The footprint pushed a little toward +x/+y, so the shadow peeks out on the lower right. */
function footprint(x: number, y: number, w: number, h: number): TilePoly {
  const [x0, y0, x1, y1] = [x + 0.1, y + 0.06, x + w + 0.2, y + h + 0.1];
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

export function furnitureShadow(f: Furniture): TilePoly | null {
  if (NONE.has(f.kind)) return null;
  const { x, y, w, h } = f.rect;
  if (ROUND.has(f.kind)) return disc(x + w / 2 + 0.12, y + h / 2 + 0.08, 0.34);
  return footprint(x, y, w, h);
}

/** A chair at tile (x, y): a small square shadow under the seat. */
function chairShadow(x: number, y: number): TilePoly {
  return footprint(x + 0.18, y + 0.18, 0.62, 0.62);
}

/** A shaded strip along the foot of the tall back walls: wide under the left wall (it blocks the light), thin under the back one. */
function backWallShade(): TilePoly[] {
  const out: TilePoly[] = [];
  for (let y = WALL_ROWS; y < FRAME.rows - 1; y++) {
    for (let x = 1; x < FRAME.cols - 1; x++) {
      if (!insideFloor(x, y)) continue;
      if (!insideFloor(x, y - 1)) out.push([[x, y], [x + 1, y], [x + 1, y + 0.14], [x, y + 0.14]]);
      if (!insideFloor(x - 1, y)) out.push([[x, y], [x + 0.36, y], [x + 0.36, y + 1], [x, y + 1]]);
    }
  }
  return out;
}

const toScreen = (poly: TilePoly): Pt[] => poly.map(([x, y]) => isoPoint(x, y));

let layer: HTMLCanvasElement | null = null;

function shadowLayer(): CanvasRenderingContext2D {
  if (!layer) {
    layer = document.createElement('canvas');
    layer.width = ISO_W;
    layer.height = ISO_H;
  }
  fitPicture(layer);
  const g = layer.getContext('2d')!;
  g.clearRect(0, 0, ISO_W, ISO_H);
  return g;
}

/** Shadows that never move (furniture, chairs, walls) and doorway thresholds, into the cached backdrop. */
export function drawStaticShadows(ctx: CanvasRenderingContext2D, plan: FloorPlan, runs: readonly Run[], doors: readonly { x: number; y: number; axis: 'x' | 'y' }[]): void {
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.35;
  for (const d of doors) pixelPoly(ctx, toScreen(thresholdOf(d.x, d.y, d.axis)), THRESHOLD);
  ctx.restore();
  const g = shadowLayer();
  const polys: TilePoly[] = [
    ...plan.furniture.map(furnitureShadow).filter((p): p is TilePoly => p !== null),
    ...plan.desks.map((d) => chairShadow(d.seat.x, d.seat.y)),
    ...plan.seats.map((s) => chairShadow(s.x, s.y)),
    ...runs.map(runShadow),
    ...backWallShade(),
  ];
  for (const p of polys) pixelPoly(g, toScreen(p), SHADOW_INDOOR);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = SHADOW_ALPHA;
  // Soft edges: shadows fall off instead of stopping in a hard pixel line (review round 2).
  ctx.filter = 'blur(1.5px)';
  ctx.drawImage(layer!, 0, 0);
  ctx.restore();
}

/** A small pixel ellipse under someone's feet (screen position of the feet), violet indoors and blue outdoors. */
export function drawFeetShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w = 12): void {
  const cx = Math.round(x) + 1;
  const cy = Math.round(y);
  const half = Math.round(w / 2);
  const [tx, ty] = tileAt(x, y);
  const tone = insideFloor(Math.floor(tx), Math.floor(ty)) ? SHADOW_INDOOR : SHADOW_OUTDOOR;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.translate(cx, cy);
  ctx.scale(1, 0.45);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, half + 1);
  grad.addColorStop(0, `${tone}cc`);
  grad.addColorStop(0.6, `${tone}88`);
  grad.addColorStop(1, `${tone}00`);
  ctx.fillStyle = grad;
  ctx.fillRect(-half - 1, -half - 1, (half + 1) * 2, (half + 1) * 2);
  ctx.restore();
}

/**
 * A soft pool of status colour on the floor under someone (UI-F09): drawn in their own depth slot
 * before them, so furniture in front still covers it. Only used when people are small on screen.
 */
export function drawStatusGlow(ctx: CanvasRenderingContext2D, x: number, y: number, colour: string): void {
  ctx.save();
  ctx.translate(Math.round(x) + 1, Math.round(y));
  ctx.scale(1, 0.5);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 13);
  grad.addColorStop(0, `${colour}aa`);
  grad.addColorStop(0.55, `${colour}55`);
  grad.addColorStop(1, `${colour}00`);
  ctx.fillStyle = grad;
  ctx.fillRect(-13, -13, 26, 26);
  ctx.restore();
}
