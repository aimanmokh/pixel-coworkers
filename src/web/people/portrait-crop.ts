import type { Point } from './anchors';
import { FRAME_H, FRAME_W } from './compose';

/**
 * Roster portraits (pure part): which square of a composed person, or of a pack frame, makes the
 * head-and-shoulders picture, the cache key it is stored under, and the cache itself. The browser
 * side that paints them is portrait.ts.
 */

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Side of the built-in crop, in sprite pixels. */
export const PORTRAIT_CROP = 16;
/** Shown size in CSS pixels: the crop at 2x. */
export const PORTRAIT_PX = PORTRAIT_CROP * 2;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Head and shoulders around the head box (14x12 at `head`; hair reaches a pixel or two above it). */
export function portraitCrop(head: Point): Rect {
  const x = clamp(head[0] - 1, 0, FRAME_W - PORTRAIT_CROP);
  const y = clamp(head[1] - 2, 0, FRAME_H - PORTRAIT_CROP);
  return { x, y, w: PORTRAIT_CROP, h: PORTRAIT_CROP };
}

/** The box around every pixel with any alpha in an RGBA buffer, or null when nothing is drawn. */
export function opaqueBounds(rgba: Uint8ClampedArray, w: number, h: number): Rect | null {
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rgba[(y * w + x) * 4 + 3] === 0) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  return maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/** Share of a pack figure's height that is head and shoulders. */
const PACK_HEAD_SHARE = 0.45;
const MIN_SIDE = 4;

/**
 * A square from the top of a pack figure, centred on it. The side is the power of two nearest the
 * head-and-shoulders height, so it shows at a whole (or halving) scale; it may reach past a narrow
 * figure, which only adds transparent margin.
 */
export function packHeadCrop(figure: Rect): Rect {
  const target = Math.max(MIN_SIDE, Math.round(figure.h * PACK_HEAD_SHARE));
  const side = 2 ** Math.round(Math.log2(target));
  return { x: figure.x + Math.floor((figure.w - side) / 2), y: figure.y, w: side, h: side };
}

/** Built-in people look the same when their looks do; a pack person depends on the pack and the variant. */
export function portraitKey(lookKey: string, pack: { readonly id: string; readonly variant: number } | null): string {
  return pack ? `pack|${pack.id}|${pack.variant}` : `built-in|${lookKey}`;
}

/** Images by key, made once each. A failed render is kept as null (with its reason) so it never retries per frame. */
export class PortraitCache<T = string> {
  private readonly entries = new Map<string, T | null>();
  private readonly failed: string[] = [];

  constructor(private readonly limit: number) {}

  get(key: string, make: () => T | null): T | null {
    if (this.entries.has(key)) return this.entries.get(key)!;
    let made: T | null;
    try {
      made = make();
    } catch (e: unknown) {
      made = null;
      this.failed.push(`${key}: ${e instanceof Error ? e.message : 'unknown error'}`);
    }
    this.entries.set(key, made);
    if (this.entries.size > this.limit) this.entries.delete(this.entries.keys().next().value!);
    return made;
  }

  size(): number {
    return this.entries.size;
  }

  /** Why renders failed, newest last (for the debug overlay). */
  failures(): readonly string[] {
    return this.failed;
  }
}
