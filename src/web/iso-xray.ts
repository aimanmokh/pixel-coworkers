import { FadeEase, hides, type FadeTarget } from './iso-fade';

/**
 * The show-through of iso-fade, drawn: a piece or wall that hides someone who matters stays solid,
 * and over its own pixels the hidden body shows as a shirt-coloured outline with a faint fill, so
 * the person reads without the furniture turning to glass. The renderer names this frame's people
 * (beginXray) before the depth-sorted items draw; each tall item then calls drawXray after itself.
 */

/** Someone the scene may show through what stands in front of them. */
export interface XrayTarget extends FadeTarget {
  /** Stable id for easing (the session id). */
  readonly key: string;
  /** Shirt colour for the outline. */
  readonly colour: string;
  /** Screen point of their feet (scene px). */
  readonly feet: readonly [number, number];
  /** Draws the body as the scene would, at its scene position. */
  draw(g: CanvasRenderingContext2D): void;
}

type Box = readonly [number, number, number, number];
type Paint = (g: CanvasRenderingContext2D) => void;

/** The patch round a person that their body can reach (scene px from the feet). */
const PATCH = { left: 16, up: 50, w: 32, h: 56 } as const;
const FILL_ALPHA = 0.35;

const ease = new FadeEase();
let frame: { targets: readonly XrayTarget[]; now: number; drawn: Set<string> } = { targets: [], now: 0, drawn: new Set() };

/** Set who may show through this frame. */
export function beginXray(targets: readonly XrayTarget[], now: number): void {
  frame = { targets, now, drawn: new Set() };
}

/**
 * A person's own item has drawn: only from now on can a piece drawn later stand in front of them.
 * The renderer's sort has the last word, so nobody shows through something drawn under them.
 */
export function markDrawn(key: string): void {
  frame.drawn.add(key);
}

/** After an occluder has drawn itself: show anyone it hides through it. `room` null for walls. */
export function drawXray(ctx: CanvasRenderingContext2D, id: string, box: Box, height: number, room: string | null, occluder: Paint): void {
  for (const t of frame.targets) {
    const v = ease.step(`${id}|${t.key}`, frame.drawn.has(t.key) && hides(box, height, room, t), frame.now);
    if (v > 0) showThrough(ctx, t, v, occluder);
  }
}

type Layer = [HTMLCanvasElement, CanvasRenderingContext2D];
let layers: { body: Layer; mark: Layer; mask: Layer } | null = null;

function layer(): Layer {
  const c = document.createElement('canvas');
  c.width = PATCH.w;
  c.height = PATCH.h;
  return [c, c.getContext('2d')!];
}

function clearAt(g: CanvasRenderingContext2D, ox: number, oy: number): void {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.clearRect(0, 0, PATCH.w, PATCH.h);
  g.setTransform(1, 0, 0, 1, -ox, -oy);
}

/** The body's 1 px ring in its shirt colour over a faint fill of the same colour. */
function paintMark(body: Layer, mark: Layer, colour: string): void {
  const [bc, bg] = body;
  const [, mg] = mark;
  mg.setTransform(1, 0, 0, 1, 0, 0);
  mg.clearRect(0, 0, PATCH.w, PATCH.h);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) mg.drawImage(bc, dx, dy);
  mg.globalCompositeOperation = 'destination-out';
  mg.drawImage(bc, 0, 0);
  mg.globalCompositeOperation = 'source-in';
  mg.fillStyle = colour;
  mg.fillRect(0, 0, PATCH.w, PATCH.h);
  bg.setTransform(1, 0, 0, 1, 0, 0);
  bg.globalCompositeOperation = 'source-in';
  bg.fillStyle = colour;
  bg.fillRect(0, 0, PATCH.w, PATCH.h);
  mg.globalCompositeOperation = 'destination-over';
  mg.globalAlpha = FILL_ALPHA;
  mg.drawImage(bc, 0, 0);
  mg.globalAlpha = 1;
  mg.globalCompositeOperation = 'source-over';
}

/** Draw the person's mark, kept to the occluder's own pixels, at strength v. */
function showThrough(ctx: CanvasRenderingContext2D, t: XrayTarget, v: number, occluder: Paint): void {
  layers ??= { body: layer(), mark: layer(), mask: layer() };
  const { body, mark, mask } = layers;
  const ox = Math.round(t.feet[0]) - PATCH.left;
  const oy = Math.round(t.feet[1]) - PATCH.up;
  clearAt(body[1], ox, oy);
  t.draw(body[1]);
  paintMark(body, mark, t.colour);
  clearAt(mask[1], ox, oy);
  occluder(mask[1]);
  mask[1].setTransform(1, 0, 0, 1, 0, 0);
  mask[1].globalCompositeOperation = 'source-in';
  mask[1].drawImage(mark[0], 0, 0);
  mask[1].globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.globalAlpha = v;
  ctx.drawImage(mask[0], ox, oy);
  ctx.restore();
}
