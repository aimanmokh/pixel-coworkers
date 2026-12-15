import { FRAME_H, FRAME_W } from './compose';
import { drawStillFigure } from './draw';
import { animePortrait } from '../anime-life/engine';
import { LIFE } from '../anime-life/stage';
import type { AnimePerson } from '../anime-life/person-life';
import { drawsAnime, PACKS } from './pack-draw';
import type { Look } from './look';
import { packFrame, variantIndex } from './pack-frames';
import { opaqueBounds, packHeadCrop, portraitCrop, portraitKey, PORTRAIT_PX, PortraitCache, type Rect } from './portrait-crop';

/**
 * Roster portraits (browser side): the head and shoulders of the person the office draws, painted
 * once per look (or pack variant) into a PNG data URL and reused by every roster render, the
 * follow drawer and its minimised bar. Null means "show the plain swatch".
 */

export type PortraitSubject = Pick<AnimePerson, 'sid' | 'look' | 'choice' | 'firstName'>;

const CACHE = new PortraitCache<string>(400);

function canvasOf(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no 2D canvas');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

/**
 * Copy `crop` of `src` at the largest whole scale that fits the portrait size (at least 1x). The
 * crop is cut first by offsetting the whole image, so a crop reaching past the edge stays exact.
 */
function scaledCrop(src: HTMLCanvasElement, crop: Rect): string {
  const cut = canvasOf(crop.w, crop.h);
  cut.ctx.drawImage(src, -crop.x, -crop.y);
  const k = Math.max(1, Math.floor(PORTRAIT_PX / Math.max(crop.w, crop.h)));
  const { canvas, ctx } = canvasOf(crop.w * k, crop.h * k);
  ctx.drawImage(cut.canvas, 0, 0, crop.w * k, crop.h * k);
  return canvas.toDataURL('image/png');
}

function builtIn(look: Look): string | null {
  const { canvas, ctx } = canvasOf(FRAME_W, FRAME_H);
  const head = drawStillFigure(ctx, look);
  return head ? scaledCrop(canvas, portraitCrop(head)) : null;
}

type Pack = NonNullable<ReturnType<typeof PACKS.active>>;

/** The pack's idle SE frame, cropped to the top of whatever it draws. */
function fromPack(pack: Pack, variant: number): string | null {
  const rect = packFrame(pack.def, variant, 'idle', 'right', 0);
  const sheet = pack.sheets.get(rect.sheet);
  if (!sheet) return null;
  const { canvas, ctx } = canvasOf(rect.w, rect.h);
  ctx.drawImage(sheet, rect.sx, rect.sy, rect.w, rect.h, 0, 0, rect.w, rect.h);
  const bounds = opaqueBounds(ctx.getImageData(0, 0, rect.w, rect.h).data, rect.w, rect.h);
  return bounds ? scaledCrop(canvas, packHeadCrop(bounds)) : null;
}

function animePortraitUrl(who: PortraitSubject): string | null {
  const look = LIFE.portraitLook(who);
  return CACHE.get(`anime|${look.key}`, () => animePortrait(look));
}

/** A cached data URL of who this is, or null when it cannot be drawn (the caller keeps the swatch). */
export function portraitUrl(who: PortraitSubject): string | null {
  if (drawsAnime()) return animePortraitUrl(who);
  const pack = PACKS.active();
  if (!pack) return CACHE.get(portraitKey(who.look.key, null), () => builtIn(who.look));
  const variant = variantIndex(pack.def, who.sid);
  return CACHE.get(portraitKey(who.look.key, { id: pack.id, variant }), () => fromPack(pack, variant));
}
