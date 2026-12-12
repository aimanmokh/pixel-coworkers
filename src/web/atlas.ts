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

const rgbaCache = new Map<string, readonly [number, number, number, number]>();

/** '#rrggbb' or '#rrggbbaa' to channels (magenta for anything else, so mistakes show). */
function rgba(hex: string): readonly [number, number, number, number] {
  const hit = rgbaCache.get(hex);
  if (hit) return hit;
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex);
  const n = m ? parseInt(m[1]!, 16) : 0xff00ff;
  const out = [(n >> 16) & 255, (n >> 8) & 255, n & 255, m?.[2] ? parseInt(m[2], 16) : 255] as const;
  rgbaCache.set(hex, out);
  return out;
}

/** Paint each frame's pixels into an ImageData in one go (much faster than a fillRect per pixel). */
function render(sprite: Sprite, recolor: Recolor | undefined): HTMLCanvasElement[] {
  return sprite.frames.map((frame) => {
    const w = frame[0]?.length ?? 0;
    const h = frame.length;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    if (w === 0 || h === 0) return canvas;
    const g = canvas.getContext('2d')!;
    const img = g.createImageData(w, h);
    frame.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x]!;
        if (ch === TRANSPARENT) continue;
        const [r, gg, b, a] = rgba(recolor?.[ch] ?? sprite.palette?.[ch] ?? PALETTE[ch] ?? '#ff00ff');
        const i = (y * w + x) * 4;
        img.data[i] = r;
        img.data[i + 1] = gg;
        img.data[i + 2] = b;
        img.data[i + 3] = a;
      }
    });
    g.putImageData(img, 0, 0);
    return canvas;
  });
}

/** Drop every cached, recoloured copy made for `key` (someone left the office). */
export function forgetRecolor(key: string): void {
  if (!key) return;
  for (const id of cache.keys()) if (id.endsWith(`|${key}`)) cache.delete(id);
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

/** How many px a sprite stands above its anchor (its north corner): how tall a piece looks. */
export function riseAbove(name: string): number {
  const s = SPRITES.get(name);
  return s ? s.anchor[1] - topRow(name) : 0;
}

/** Frame 0 of a sprite scaled to fit a w x h box and centred, crisp: for the layout editor's palette. */
export function drawSpriteFit(ctx: CanvasRenderingContext2D, name: string, w: number, h: number): boolean {
  const img = frames(name, undefined, '')?.[0];
  if (!img || img.width === 0) return false;
  const k = Math.min(w / img.width, h / img.height, 2);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, Math.round((w - img.width * k) / 2), Math.round((h - img.height * k) / 2), Math.round(img.width * k), Math.round(img.height * k));
  return true;
}
