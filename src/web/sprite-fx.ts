import { SPRITES } from './sprites/index';
import { TRANSPARENT } from './sprites/format';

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

/** Snow on top of a sprite: the top pixel of every column white, the one under it on broad tops too. */
export function drawSnowCap(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, frame: number, night: boolean): void {
  const colour = night ? '#9aa4c0' : '#f4f8fc';
  const layer = build(`snow|${name}|${frame}|${colour}`, name, frame, (rows, g) => {
    g.fillStyle = colour;
    const w = rows[0]!.length;
    for (let cx = 0; cx < w; cx++) {
      const top = rows.findIndex((row) => row[cx] !== TRANSPARENT && row[cx] !== '*');
      if (top < 0) continue;
      g.fillRect(cx, top, 1, 1);
      const left = rows[top]![cx - 1] ?? TRANSPARENT;
      const right = rows[top]![cx + 1] ?? TRANSPARENT;
      if (left !== TRANSPARENT && right !== TRANSPARENT) g.fillRect(cx, top + 1, 1, 1);
    }
  });
  blit(ctx, name, layer, x, y);
}
