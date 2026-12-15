import type { BodyLayers } from './body';
import type { HeadLayers } from './head';
import { crownOf } from './hair/style';
import { hairStyle } from './hair/registry';
import { Lru } from './lru';
import { bobOf, bodyLayers, headLayers, headShift, outlined, stackLayers } from './person';
import { coloursOf } from './palette';
import type { PixelGrid } from './pixels';
import { ORIGIN } from './pixels';
import { bodyKey, headKey, quantise } from './quantise';
import { ANIME_FEET, ANIME_H, ANIME_STILL, ANIME_W, type AnimeLook, type AnimeMood, type AnimeState } from './types';

/**
 * The canvas side of the anime people. A finished frame is one small canvas, kept by its rounded
 * state; heads and bodies are kept apart as well, because a new frame is usually a known body
 * under a known head. Nothing here reads a canvas back.
 */

/** About 4 KB of pixels each: 6 MB of frames at most. */
const FRAMES_MAX = 1500;
/** Mostly 4 KB each, of heads and of bodies: 8 to 12 MB at most. */
const LAYERS_MAX = 1200;
const PORTRAITS_MAX = 400;

/** A finished frame; its canvas is painted over for another once the cache is full. */
interface Frame {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  /** Goes up each time the canvas is painted over. */
  version: number;
}

const frames = new Lru<Frame>(FRAMES_MAX);
const heads = new Lru<HeadLayers>(LAYERS_MAX);
const bodies = new Lru<BodyLayers>(LAYERS_MAX);
const portraits = new Lru<string>(PORTRAITS_MAX);

function makeCanvas(w: number, h: number): readonly [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no 2D canvas for the anime people');
  return [canvas, ctx];
}

function newFrame(): Frame {
  const [canvas, ctx] = makeCanvas(ANIME_W, ANIME_H);
  return { canvas, ctx, version: 0 };
}

function toFrame(grid: PixelGrid, spare: Frame | undefined): Frame {
  const frame = spare ?? newFrame();
  frame.version += 1;
  frame.ctx.putImageData(new ImageData(new Uint8ClampedArray(grid.data.buffer), ANIME_W, ANIME_H), 0, 0);
  return frame;
}

/** The outlined frame for a state, from the cache or stacked from its layers. */
function frameOf(look: AnimeLook, state: AnimeState): Frame {
  const s = quantise(look, state);
  const head = headKey(look, s, bobOf(look, s));
  const body = bodyKey(look, s);
  return frames.get(`${head}#${body}#${s.tilt}`, (spare) =>
    toFrame(outlined(stackLayers(bodies.get(body, () => bodyLayers(look, s)), heads.get(head, () => headLayers(look, s)), s, coloursOf(look).skin)), spare),
  );
}

/** Draw a person with their feet at (x, y) in world pixels. */
export function drawAnime(ctx: CanvasRenderingContext2D, look: AnimeLook, state: AnimeState, x: number, y: number): void {
  at(ctx, frameOf(look, state), x, y);
}

const at = (ctx: CanvasRenderingContext2D, frame: Frame, x: number, y: number): void => ctx.drawImage(frame.canvas, Math.round(x) - ANIME_FEET.x, Math.round(y) - ANIME_FEET.y);

/** One person's picture, kept while their state is: most pictures of the office change nobody. */
export class AnimeFigure {
  private frame: Frame | null = null;
  private version = 0;
  private look = '';
  private stamp = NaN;

  /** `stamp` changes whenever `state` does. */
  draw(ctx: CanvasRenderingContext2D, look: AnimeLook, state: AnimeState, stamp: number, x: number, y: number): void {
    const kept = this.frame !== null && this.frame.version === this.version && this.stamp === stamp && this.look === look.key;
    const frame = kept ? this.frame! : frameOf(look, state);
    this.frame = frame;
    this.version = frame.version;
    this.stamp = stamp;
    this.look = look.key;
    at(ctx, frame, x, y);
  }
}

/** Where the head is, in pixels from the feet (up is negative). */
export interface AnimeHead {
  /** The middle of the head. */
  readonly x: number;
  readonly y: number;
  /** The highest hair, outline included: tags and bubbles go above this. */
  readonly top: number;
}

/** Row of the middle of the face, in model coordinates. */
const HEAD_ROW = 8;

export function animeHead(state: AnimeState, look: AnimeLook): AnimeHead {
  const s = quantise(look, state);
  const [dx, dy] = headShift(s);
  const down = bobOf(look, s) + s.nod + dy + ORIGIN - ANIME_FEET.y;
  const style = hairStyle(look.hair);
  const spike = Math.max(0, ...(style.spikes ?? []).map(([, , height]) => Math.trunc(height)));
  return { x: dx, y: HEAD_ROW + down, top: crownOf(style) - spike - 1 + down };
}

/** Head and shoulders, 16 pixels square at twice the size. */
const PORTRAIT_CROP = 16;
const PORTRAIT_SCALE = 2;
const PORTRAIT_TURN = 20;

/** A data URL of the face for the roster, made once per look and mood. */
export function animePortrait(look: AnimeLook, mood: AnimeMood | null = null): string {
  return portraits.get(`${look.key}|${mood ?? ''}`, () => {
    const state: AnimeState = { ...ANIME_STILL, body: PORTRAIT_TURN, mood };
    const side = PORTRAIT_CROP * PORTRAIT_SCALE;
    const [canvas, ctx] = makeCanvas(side, side);
    const left = ANIME_FEET.x - PORTRAIT_CROP / 2;
    const top = Math.max(0, animeHead(state, look).top + ANIME_FEET.y + 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frameOf(look, state).canvas, -left * PORTRAIT_SCALE, -top * PORTRAIT_SCALE, ANIME_W * PORTRAIT_SCALE, ANIME_H * PORTRAIT_SCALE);
    return canvas.toDataURL('image/png');
  });
}

/** How many frames and layers are kept, for the debug overlay. */
export const animeCacheSize = (): { readonly frames: number; readonly heads: number; readonly bodies: number } => ({ frames: frames.size, heads: heads.size, bodies: bodies.size });
