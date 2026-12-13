import { frameCount, hasSprite } from '../atlas';
import type { Pose } from '../person';
import { SPRITES } from '../sprites/index';
import { seatOffset } from './anchors';
import { compose, FRAME_H, FRAME_W, FEET, type Grid } from './compose';
import { face3q, FACE_COLOURS, type Expression, type FacePixel } from './faces3q';
import { hash, type Look } from './look';
import { PERSON_NAMING, type Naming, type View } from './names';
import { bodyFrame, facingOf, impliedFace, resolveBody, type Activity, type Anim, type ResolvedBody } from './poses';

/**
 * Browser side of the layered people: picks the body for the pose, composes (cached per look,
 * body and frame in a small LRU of canvases), mirrors, and draws the live face between the
 * under and over layers. Each person keeps their own animation phase.
 */

export interface LayeredFigure {
  readonly sid: string;
  readonly look: Look;
  activity?(now: number): Activity | null;
  isTalking?(now: number): boolean;
}

interface Cached {
  readonly under: HTMLCanvasElement;
  readonly over: HTMLCanvasElement | null;
  readonly head: readonly [number, number];
}

const LRU_MAX = 2000;
const cache = new Map<string, Cached>();

const HEX = /^#[0-9a-f]{6}$/i;

/** RGBA bytes of a grid of #rrggbb colours (null cells transparent), or null when a colour is not plain hex. */
export function gridPixels(grid: Grid, w: number, h: number): Uint8ClampedArray<ArrayBuffer> | null {
  const out = new Uint8ClampedArray(new ArrayBuffer(w * h * 4));
  for (let y = 0; y < grid.length && y < h; y++) {
    const row = grid[y]!;
    for (let x = 0; x < row.length && x < w; x++) {
      const colour = row[x];
      if (!colour) continue;
      if (!HEX.test(colour)) return null;
      const n = parseInt(colour.slice(1), 16);
      out.set([(n >> 16) & 255, (n >> 8) & 255, n & 255, 255], (y * w + x) * 4);
    }
  }
  return out;
}

function toCanvas(grid: Grid): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = FRAME_W;
  canvas.height = FRAME_H;
  const g = canvas.getContext('2d')!;
  const bytes = gridPixels(grid, FRAME_W, FRAME_H);
  if (bytes) {
    g.putImageData(new ImageData(bytes, FRAME_W, FRAME_H), 0, 0);
    return canvas;
  }
  grid.forEach((row, y) =>
    row.forEach((colour, x) => {
      if (!colour) return;
      g.fillStyle = colour;
      g.fillRect(x, y, 1, 1);
    }),
  );
  return canvas;
}

function composite(look: Look, body: ResolvedBody, frame: number, naming: Naming, raiseHand: boolean): Cached {
  const id = `${look.key}#${body.name}#${frame}#${raiseHand ? 1 : 0}`;
  const hit = cache.get(id);
  if (hit) {
    cache.delete(id);
    cache.set(id, hit);
    return hit;
  }
  const c = compose({ look, body, frame, naming, sprites: (n) => SPRITES.get(n), raiseHand });
  const made: Cached = { under: toCanvas(c.under), over: c.over ? toCanvas(c.over) : null, head: c.head };
  cache.set(id, made);
  if (cache.size > LRU_MAX) cache.delete(cache.keys().next().value!);
  return made;
}

/** When each person's current animation started, so loops begin at frame 0 and people never move in lockstep. */
const started = new Map<string, { name: string; since: number }>();

export function timedFrame(sid: string, name: string, now: number): number {
  const s = SPRITES.get(name);
  return s?.fps ? ticks(sid, name, now, s.fps) % s.frames.length : 0;
}

/** Frames elapsed since this person's current animation started (unwrapped, for one-shot anims). */
function ticks(sid: string, name: string, now: number, fps: number): number {
  let at = started.get(sid);
  if (!at || at.name !== name) {
    if (started.size > 500) started.clear();
    at = { name, since: now - (hash(`${sid}:phase`) % 700) };
    started.set(sid, at);
  }
  return Math.floor(((now - at.since) / 1000) * fps);
}

const RAISE_ART: ReadonlySet<Anim> = new Set(['raise-hand', 'sit-raise-hand']);

function blit(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, left: number, top: number, flip: boolean): void {
  if (!flip) return void ctx.drawImage(img, left, top);
  ctx.save();
  ctx.translate(left + FRAME_W, top);
  ctx.scale(-1, 1);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

function drawFacePixels(ctx: CanvasRenderingContext2D, px: readonly FacePixel[], head: readonly [number, number], left: number, top: number, flip: boolean, skinShade: string): void {
  for (const [hx, hy, k] of px) {
    const fx = head[0] + hx - 2;
    const fy = head[1] + hy - 3;
    ctx.fillStyle = k === 's' ? skinShade : FACE_COLOURS[k];
    ctx.fillRect(left + (flip ? FRAME_W - 1 - fx : fx), top + fy, 1, 1);
  }
}

const EXPRESSIONS: ReadonlySet<string> = new Set<Expression>(['neutral', 'focused', 'happy', 'frustrated', 'surprised', 'tired', 'thinking', 'yawn', 'worried', 'asleep', 'talking']);

/** The game's face wins; a neutral face takes the one the pose implies (wave = happy, phone = talking...). */
export function expressionFor(p: Pose, anim: Anim): Expression {
  if ((p.seated && p.headDown) || anim === 'sit-sleep') return 'asleep';
  const implied = impliedFace(anim);
  if ((p.face ?? 'neutral') === 'neutral' && implied && EXPRESSIONS.has(implied)) return implied as Expression;
  return p.face ?? 'neutral';
}

/**
 * Draw a layered person with their feet at screen (x, y). Returns false when no body exists
 * (the caller then uses the legacy sprites).
 */
export function drawLayered(ctx: CanvasRenderingContext2D, fig: LayeredFigure, p: Pose, now: number, x: number, y: number): boolean {
  const naming = PERSON_NAMING;
  const { view, flip } = facingOf(p.dir);
  const activity = fig.activity?.(now) ?? null;
  const body = resolveBody(p, view, fig.look.build, naming, hasSprite, activity);
  if (!body) return false;
  const fps = SPRITES.get(body.name)?.fps ?? 0;
  const frame = bodyFrame(p, body, frameCount(body.name), () => (fps ? ticks(fig.sid, body.name, now, fps) : 0));
  const raiseHand = p.arms === 'raise' && activity !== 'pingpong' && !RAISE_ART.has(body.anim);
  const c = composite(fig.look, body, frame, naming, raiseHand);
  const bounce = p.lift >= 2 ? p.lift : 0;
  const [sx, sy] = seatOffset(body.anim, flip);
  const left = Math.round(x) + sx - FEET[0];
  const top = Math.round(y) + sy - FEET[1] - bounce;
  blit(ctx, c.under, left, top, flip);
  const talking = fig.isTalking?.(now) ?? false;
  const face = face3q(expressionFor(p, body.anim), p.blink, talking, Math.floor((now + (hash(`${fig.sid}:talk`) % 400)) / 180));
  if (body.view === 'se') drawFacePixels(ctx, face.features, c.head, left, top, flip, fig.look.skin[1]);
  drawFacePixels(ctx, face.marks, c.head, left, top, flip, fig.look.skin[1]);
  if (c.over) blit(ctx, c.over, left, top, flip);
  return true;
}

/** Core bodies every build must have (checked by the tests). */
const CORE: readonly Anim[] = ['idle', 'walk', 'sit', 'sit-type'];

export function coreSetReady(naming: Naming, has: (name: string) => boolean): boolean {
  return CORE.every((anim) => (['se', 'ne'] as const).every((v: View) => naming.body(anim, 'average', v).some(has)));
}

const PORTRAIT_POSE: Pose = { dir: 'right', step: 0, seated: false, arms: 'down', frame: 0, headDown: false, lift: 0, blink: false, face: 'neutral' };

/**
 * A still, neutral person facing SE (front three-quarter) with the frame's top-left at (0, 0), for
 * the roster portraits. Returns the head-box corner, or null when no body exists for the look.
 */
export function drawStillFigure(ctx: CanvasRenderingContext2D, look: Look): readonly [number, number] | null {
  const body = resolveBody(PORTRAIT_POSE, 'se', look.build, PERSON_NAMING, hasSprite, null);
  if (!body) return null;
  const c = composite(look, body, 0, PERSON_NAMING, false);
  ctx.drawImage(c.under, 0, 0);
  const face = face3q('neutral', false, false, 0);
  if (body.view === 'se') drawFacePixels(ctx, face.features, c.head, 0, 0, false, look.skin[1]);
  drawFacePixels(ctx, face.marks, c.head, 0, 0, false, look.skin[1]);
  if (c.over) ctx.drawImage(c.over, 0, 0);
  return c.head;
}
