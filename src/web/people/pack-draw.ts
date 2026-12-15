import { artOf, validateCharacters } from '../../core/sprite-pack';
import { apiTarget } from '../config';
import { socketUrl } from '../net';
import type { Pose } from '../person';
import { animeOn, figureLift, setArt } from './art';
import type { LayeredFigure } from './draw';
import { hash } from './look';
import { frameIndex, packAnimFor, packFrame, variantIndex, type FrameRect } from './pack-frames';
import { listPacks, PackLoader, type NoticeFn, type PackFetcher, type PackSummary } from './pack-loader';
import { wantedAnim } from './poses';

/**
 * Browser side of character packs: fetches through /api/packs with the session token, keeps the
 * active pack, and draws a person from it (nearest-neighbour, feet on the anchor). When no pack is
 * active drawPackPerson returns false and the built-in people draw as before.
 */

async function apiGet(path: string): Promise<Response> {
  const target = apiTarget(socketUrl());
  if (!target) throw new Error('not connected to Pixel Coworkers');
  const res = await fetch(`${target.base}${path}`, { headers: { 'x-bullpen-token': target.token } });
  if (!res.ok) throw new Error(`${path.split('/').pop()} answered ${res.status}`);
  return res;
}

const browserFetcher: PackFetcher<ImageBitmap> = {
  json: async (path) => (await apiGet(path)).json(),
  image: async (path) => {
    const blob = await (await apiGet(path)).blob();
    if (blob.type !== 'image/png') throw new Error(`${path.split('/').pop()} is not a PNG`);
    return createImageBitmap(blob);
  },
};

let noticeListener: NoticeFn = () => undefined;

export function onPackNotice(fn: NoticeFn): void {
  noticeListener = fn;
}

/** The page's one pack loader (apply it from the characters config). */
export const PACKS = new PackLoader(browserFetcher, (message) => noticeListener(message));

/** Bubble / tag height above the feet for whoever is drawing people right now. */
export function figureHeadLift(builtIn: number): number {
  return PACKS.headLift(figureLift(builtIn));
}

/** The anime people are on: chosen (the default), and no pack is drawing everyone. */
export const drawsAnime = (): boolean => animeOn(PACKS.active() !== null);

/** A characters.json document arrived: the art it asks for, then its pack. */
export function applyCharacters(doc: unknown): void {
  const config = validateCharacters(doc);
  setArt(artOf(config));
  void PACKS.apply(config);
}

/** When each person's current pack animation started, so people never move in lockstep. */
const started = new Map<string, { anim: string; since: number }>();

function ticks(sid: string, anim: string, now: number, fps: number): number {
  if (!fps) return 0;
  let at = started.get(sid);
  if (!at || at.anim !== anim) {
    if (started.size > 500) started.clear();
    at = { anim, since: now - (hash(`${sid}:phase`) % 700) };
    started.set(sid, at);
  }
  return Math.floor(((now - at.since) / 1000) * fps);
}

function blit(ctx: CanvasRenderingContext2D, img: CanvasImageSource, r: FrameRect, left: number, top: number, scale: number): void {
  const dw = Math.max(1, Math.round(r.w * scale));
  const dh = Math.max(1, Math.round(r.h * scale));
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (r.flip) {
    ctx.translate(left + dw, top);
    ctx.scale(-1, 1);
    ctx.drawImage(img, r.sx, r.sy, r.w, r.h, 0, 0, dw, dh);
  } else {
    ctx.drawImage(img, r.sx, r.sy, r.w, r.h, left, top, dw, dh);
  }
  ctx.restore();
}

/** Draw a person from the active pack with their feet at screen (x, y); false when no pack is active. */
export function drawPackPerson(ctx: CanvasRenderingContext2D, fig: LayeredFigure, p: Pose, now: number, x: number, y: number): boolean {
  const pack = PACKS.active();
  if (!pack) return false;
  const { def, scale } = pack;
  const animId = packAnimFor(def, wantedAnim(p, fig.activity?.(now) ?? null));
  const anim = def.anims[animId] ?? def.anims.idle;
  const frame = frameIndex(p, animId, anim, () => ticks(fig.sid, animId, now, anim.fps));
  const rect = packFrame(def, variantIndex(def, fig.sid), animId, p.dir, frame);
  const img = pack.sheets.get(rect.sheet);
  if (!img) return false;
  const anchorX = rect.flip ? def.frameWidth - def.anchor.x : def.anchor.x;
  const bounce = p.lift >= 2 ? p.lift : 0;
  blit(ctx, img, rect, Math.round(x - anchorX * scale), Math.round(y - def.anchor.y * scale) - bounce, scale);
  return true;
}

/** Installed packs, for the picker. */
export function packList(): Promise<PackSummary[]> {
  return listPacks(browserFetcher);
}
