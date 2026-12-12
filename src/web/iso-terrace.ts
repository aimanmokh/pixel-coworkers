import { drawSprite, hasSprite } from './atlas';
import { isoPoint, type Item } from './iso-proj';

/**
 * The terrace's pergola: drawn as its four posts (each sorted at its own corner, so a chair in
 * front of a post hides it, not the other way round) and its slatted roof (drawn over everyone
 * under it, as a roof is).
 */

const PERGOLA = 'iso-pergola';

/** Where each post stands in the pergola sprite (pixel rect) and which footprint corner it marks (0..1 along x and y). */
interface Post {
  readonly rect: readonly [x: number, y: number, w: number, h: number];
  readonly corner: readonly [cx: 0 | 1, cy: 0 | 1];
}

/** Post columns below the roof beams, measured on the sprite (anchor 48, 55 = the north corner). */
const POSTS: readonly Post[] = [
  { rect: [44, 53, 9, 7], corner: [0, 0] },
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
export function pergolaItems(x: number, y: number, w: number, h: number): Item[] {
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
    depth: x + w + y + h + 20,
    draw: (ctx) =>
      drawClipped(ctx, ax, ay, (l, t) => {
        ctx.rect(l - 1, t - 1, 116, 114);
        for (const { rect: [rx, ry, rw, rh] } of POSTS) ctx.rect(l + rx, t + ry, rw, rh);
      }),
  };
  return [...posts, roof];
}
