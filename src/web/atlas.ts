import { TRANSPARENT, type Sprite } from './sprites/format';
import { SPRITES } from './sprites/index';
import { PALETTE } from './sprites/palette';

/**
 * Turns text sprites into canvases once and draws them by name. People are
 * recoloured per person (skin, hair, shirt, trousers, shoes) and cached.
 */

export type Recolor = Readonly<Record<string, string>>;

export interface DrawOptions {
  /** Explicit frame; otherwise animated sprites play at their fps using `t`. */
  readonly frame?: number;
  readonly t?: number;
  /** Mirror horizontally (sprites that face right, drawn facing left). */
  readonly flip?: boolean;
  readonly recolor?: Recolor;
  /** Cache key for the recolour (e.g. the session id). */
  readonly recolorKey?: string;
  readonly alpha?: number;
}

const cache = new Map<string, HTMLCanvasElement[]>();

function render(sprite: Sprite, recolor: Recolor | undefined): HTMLCanvasElement[] {
  return sprite.frames.map((frame) => {
    const canvas = document.createElement('canvas');
    canvas.width = frame[0]?.length ?? 0;
    canvas.height = frame.length;
    const g = canvas.getContext('2d')!;
    frame.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (ch === TRANSPARENT) return;
        g.fillStyle = recolor?.[ch] ?? sprite.palette?.[ch] ?? PALETTE[ch] ?? '#ff00ff';
        g.fillRect(x, y, 1, 1);
      });
    });
    return canvas;
  });
}

function frames(name: string, recolor?: Recolor, key = ''): HTMLCanvasElement[] | null {
  const id = `${name}|${key}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const sprite = SPRITES.get(name);
  if (!sprite) return null;
  const made = render(sprite, recolor);
  cache.set(id, made);
  return made;
}

export function hasSprite(name: string): boolean {
  return SPRITES.has(name);
}

export function frameCount(name: string): number {
  return SPRITES.get(name)?.frames.length ?? 0;
}

/** Draw `name` with its anchor at world position (x, y). Returns false if the sprite does not exist. */
export function drawSprite(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, o: DrawOptions = {}): boolean {
  const sprite = SPRITES.get(name);
  const list = frames(name, o.recolor, o.recolorKey ?? '');
  if (!sprite || !list || list.length === 0) return false;
  const index =
    o.frame !== undefined
      ? ((o.frame % list.length) + list.length) % list.length
      : sprite.fps && o.t !== undefined
        ? Math.floor((o.t / 1000) * sprite.fps) % list.length
        : 0;
  const img = list[index]!;
  const [ax, ay] = sprite.anchor;
  const left = Math.round(x) - (o.flip ? img.width - ax : ax);
  const top = Math.round(y) - ay;
  ctx.save();
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  if (o.flip) {
    ctx.translate(left + img.width, top);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0);
  } else {
    ctx.drawImage(img, left, top);
  }
  ctx.restore();
  return true;
}

/** First row (from the top) that has any pixel, for aligning overlays between poses. */
export function topRow(name: string, frame = 0): number {
  const f = SPRITES.get(name)?.frames[frame];
  if (!f) return 0;
  const i = f.findIndex((row) => [...row].some((c) => c !== TRANSPARENT));
  return i < 0 ? 0 : i;
}
