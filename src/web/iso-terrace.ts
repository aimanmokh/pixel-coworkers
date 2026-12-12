import type { FloorPlan } from '../core/floorplan';
import { drawSprite, hasSprite } from './atlas';
import { isoPoint, type Item } from './iso-proj';
import { softPool } from './pixel-draw';
import { drawSnowCap } from './sprite-fx';

/**
 * The terrace's pergola: drawn as its four posts (each sorted at its own corner, so a chair in
 * front of a post hides it, not the other way round) and its slatted roof (drawn over everyone
 * under it, as a roof is), with snow along its slats when it snows.
 */

const PERGOLA = 'iso-pergola';

/** Where each post stands in the pergola sprite (pixel rect) and which footprint corner it marks (0..1 along x and y). */
interface Post {
  readonly rect: readonly [x: number, y: number, w: number, h: number];
  readonly corner: readonly [cx: 0 | 1, cy: 0 | 1];
}

/** Post columns below the roof beams, measured on the sprite (anchor 48, 55 = the north corner; the back post is hidden under the roof). */
const POSTS: readonly Post[] = [
  { rect: [103, 40, 9, 50], corner: [1, 0] },
  { rect: [2, 34, 8, 49], corner: [0, 1] },
  { rect: [60, 60, 9, 52], corner: [1, 1] },
];

function drawClipped(ctx: CanvasRenderingContext2D, ax: number, ay: number, clip: (left: number, top: number) => void): void {
  const left = Math.round(ax) - 48;
  const top = Math.round(ay) - 55;
  ctx.save();
  ctx.beginPath();
  clip(left, top);
  ctx.clip('evenodd');
  drawSprite(ctx, PERGOLA, ax, ay);
  ctx.restore();
}

/** The pergola over a w x h footprint at (x, y): four post items and one roof item. */
export function pergolaItems(x: number, y: number, w: number, h: number, snow = false): Item[] {
  if (!hasSprite(PERGOLA)) return [];
  const [ax, ay] = isoPoint(x, y);
  const posts: Item[] = POSTS.map(({ rect: [rx, ry, rw, rh], corner: [cx, cy] }) => {
    const px = x + cx * w;
    const py = y + cy * h;
    return {
      depth: px + py - 0.5,
      box: [px - 0.12, py - 0.12, px + 0.12, py + 0.12] as const,
      draw: (ctx) => drawClipped(ctx, ax, ay, (l, t) => ctx.rect(l + rx, t + ry, rw, rh)),
    };
  });
  const roof: Item = {
    // Over everything round it (people under it, the cut-away walls beside it); only a parasol goes on top.
    depth: x + w + y + h + 20,
    draw: (ctx) => {
      drawStrands(ctx, stringLightPoints(x, y, w, h), false);
      drawClipped(ctx, ax, ay, (l, t) => {
        ctx.rect(l - 1, t - 1, 116, 114);
        for (const { rect: [rx, ry, rw, rh] } of POSTS) ctx.rect(l + rx, t + ry, rw, rh);
      });
      // Snow along every slat and beam of the roof.
      if (snow) drawSnowCap(ctx, PERGOLA, ax, ay, 0);
    },
  };
  return [...posts, roof];
}

/* ------------------------------------------------------------------ festoon lights */

/** Festoon strands hang just under the pergola's beams (2.3 m), sagging a little between the posts. */
const STRAND_H = 44;
const SAG = 3;
const BULBS_PER_TILE = 2;

/** One bulb: where it hangs over the floor (tiles) and how high (px). */
export interface Bulb {
  readonly x: number;
  readonly y: number;
  readonly h: number;
}

/** Three strands run the length of the pergola, a bulb every half tile, sagging in the middle. */
export function stringLightPoints(x: number, y: number, w: number, h: number): Bulb[][] {
  return [0.25, 0.5, 0.75].map((f) => {
    const sy = y + f * h;
    const n = w * BULBS_PER_TILE;
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      return { x: x + t * w, y: sy, h: STRAND_H - SAG * 4 * t * (1 - t) };
    });
  });
}

const WIRE = '#2a2233';
const BULB_OFF = '#cfd6de';
const BULB_ON = '#ffe9a8';
const BULB_HALO = '#ffcf8a';
const at = (b: Bulb): [number, number] => {
  const [sx, sy] = isoPoint(b.x, b.y);
  return [Math.round(sx), Math.round(sy - b.h)];
};

/** The strands: a 1 px wire with a bulb every half tile, unlit by day, lit (with a halo) at night. */
function drawStrands(ctx: CanvasRenderingContext2D, strands: readonly (readonly Bulb[])[], lit: boolean): void {
  ctx.save();
  for (const strand of strands) {
    const pts = strand.map(at);
    if (!lit) {
      ctx.fillStyle = WIRE;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [x0, y0] = pts[i]!;
        const [x1, y1] = pts[i + 1]!;
        for (let px = Math.min(x0, x1); px <= Math.max(x0, x1); px++) {
          const t = x1 === x0 ? 0 : (px - x0) / (x1 - x0);
          ctx.fillRect(px, Math.round(y0 + (y1 - y0) * t), 1, 1);
        }
      }
    }
    for (const [bx, by] of pts.slice(1, -1)) {
      if (lit) {
        ctx.fillStyle = BULB_HALO;
        ctx.globalAlpha = 0.45;
        ctx.fillRect(bx - 1, by, 4, 3);
        ctx.fillRect(bx, by - 1, 2, 5);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = lit ? BULB_ON : BULB_OFF;
      ctx.fillRect(bx, by + 1, 2, 2);
    }
  }
  ctx.restore();
}

/** At night the festoon lights are lit over the night grade, with a warm glow on the deck under each strand. */
export function drawTerraceLights(ctx: CanvasRenderingContext2D, plan: FloorPlan): void {
  for (const f of plan.furniture) {
    if (f.kind !== 'pergola') continue;
    const strands = stringLightPoints(f.rect.x, f.rect.y, f.rect.w, f.rect.h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const strand of strands) {
      for (const b of strand.filter((_, i) => i % 2 === 1)) softPool(ctx, ...isoPoint(b.x, b.y), 0.9, BULB_HALO, 0.1);
    }
    ctx.restore();
    drawStrands(ctx, strands, true);
  }
}

/** A railing segment's frame: 1 closes the start of a run (no rail before it), 2 adds the end post, 0 runs on. */
export function railFrame(before: boolean, after: boolean): number {
  if (!before) return 1;
  return after ? 0 : 2;
}
