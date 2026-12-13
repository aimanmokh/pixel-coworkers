import { SPRITES } from './sprites/index';
import { snowCapCells } from './snow-cap';

/**
 * Derived pixel layers of a sprite frame, built once from its text and cached: the pixels that give
 * off light (redrawn over the night tint) and a snow cap (the top pixel or two of every column).
 */

const cache = new Map<string, HTMLCanvasElement | null>();

function build(key: string, name: string, frame: number, paint: (rows: readonly string[], g: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const sprite = SPRITES.get(name);
  const rows = sprite?.frames[frame % Math.max(1, sprite.frames.length)];
  if (!rows || rows.length === 0 || typeof document === 'undefined') {
    cache.set(key, null);
    return null;
  }
  const c = document.createElement('canvas');
  c.width = rows[0]!.length;
  c.height = rows.length;
  paint(rows, c.getContext('2d')!);
  cache.set(key, c);
  return c;
}

function blit(ctx: CanvasRenderingContext2D, name: string, layer: HTMLCanvasElement | null, x: number, y: number): void {
  const sprite = SPRITES.get(name);
  if (!layer || !sprite) return;
  ctx.drawImage(layer, Math.round(x) - sprite.anchor[0], Math.round(y) - sprite.anchor[1]);
}

/** Draw only the pixels of `name` whose keys are in `keys`, each in `colour` (or its own colour when null). */
export function drawKeys(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, frame: number, keys: string, colour: string): void {
  const layer = build(`keys|${name}|${frame}|${keys}|${colour}`, name, frame, (rows, g) => {
    g.fillStyle = colour;
    rows.forEach((row, ry) => [...row].forEach((ch, rx) => keys.includes(ch) && g.fillRect(rx, ry, 1, 1)));
  });
  blit(ctx, name, layer, x, y);
}

/** Snow and its cool underside: one colour by day and night (street items take the night grade after they are drawn). */
export const SNOW_CAP = { lit: '#f4f8fc', shade: '#b9c5d8' } as const;

/** How deep snow lies on a sprite: on broad tops (`depth` px) and as a blanket over each column's top (hedges, roofs). */
const CAP_DEPTH: Readonly<Record<string, readonly [depth: number, blanket: number]>> = {
  'iso-hedge': [1, 5],
  'iso-bus-stop-roof': [3, 3],
  'iso-pergola': [2, 0],
  // The garden (SITE-03): a blanket on the clipped hedges, a cap on the bushes and beds, a line along the bench slats
  'iso-hedge-box': [1, 5],
  'iso-hedge-flower': [1, 5],
  'iso-bush-flower': [2, 3],
  'iso-planter-long': [2, 4],
  'iso-bench': [1, 2],
};

/** How deep snow lies on a sprite: [depth on broad tops, blanket over each column's top]. */
export function capDepth(name: string): readonly [number, number] {
  return CAP_DEPTH[name] ?? [2, 0];
}

/** Snow on a sprite: on every upward-facing pixel (each branch, roof edge, hedge top), deeper on broad tops (snow-cap.ts). */
export function drawSnowCap(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, frame: number, _night = false, colours: { lit: string; shade: string } = SNOW_CAP): void {
  const layer = build(`snow|${name}|${frame}|${colours.lit}`, name, frame, (rows, g) => {
    const [depth, blanket] = capDepth(name);
    for (const c of snowCapCells(rows, depth, blanket)) {
      g.fillStyle = c.shade ? colours.shade : colours.lit;
      g.fillRect(c.x, c.y, 1, 1);
    }
  });
  blit(ctx, name, layer, x, y);
}
