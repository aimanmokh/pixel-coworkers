import type { Box } from './bubble-layout';
import { NEEDS_YOU } from './status-tone';

/**
 * The "needs you" beacon (docs/JUDGE-REVIEW.md B3): an amber ring on the floor around the person
 * and a raised-hand icon over their head, drawn on the screen layer at one constant size, so it
 * reads at fit zoom as well as close up. The ring steps between two sizes; nothing is smooth.
 */

const INK = '#1c1a26';
const HAND = [
  '0010100',
  '0110110',
  '0110110',
  '1110110',
  '1111111',
  '0111111',
  '0111110',
  '0011110',
  '0011100',
];

const PULSE_MS = 420;

export interface BeaconMetrics {
  /** Ring radii in device pixels (2:1, on the floor). */
  readonly rx: number;
  readonly ry: number;
  /** Ring thickness. */
  readonly line: number;
  /** Hand icon size and its pixel size. */
  readonly hand: number;
  readonly px: number;
}

export function beaconMetrics(dpr: number, now = 0): BeaconMetrics {
  const px = Math.max(1, Math.round(2 * dpr));
  const wide = Math.floor(now / PULSE_MS) % 2 === 0;
  const ry = (wide ? 9 : 8) * px;
  return { rx: ry * 2, ry, line: px, hand: HAND.length * px, px };
}

/** Screen room the hand icon takes above a head at (x, headY). */
export function beaconBoxes(dpr: number, x: number, headY: number): Box[] {
  const m = beaconMetrics(dpr);
  const w = (HAND[0]!.length + 2) * m.px;
  const h = m.hand + 2 * m.px;
  return [{ x: Math.round(x - w / 2), y: Math.round(headY - h - 2 * m.px), w, h }];
}

/** A whole-pixel elliptical ring of thickness `line` (rows of an outer ellipse minus an inner one). */
function ring(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, line: number): void {
  for (let dy = -ry; dy < ry; dy += line) {
    const k = (Math.abs(dy + line / 2)) / ry;
    if (k >= 1) continue;
    const outer = Math.round((rx * Math.sqrt(1 - k * k)) / line) * line;
    const ki = Math.abs(dy + line / 2) / Math.max(1, ry - line);
    const inner = ki >= 1 ? 0 : Math.round(((rx - 2 * line) * Math.sqrt(1 - ki * ki)) / line) * line;
    ctx.fillRect(cx - outer, cy + dy, outer - inner, line);
    ctx.fillRect(cx + inner, cy + dy, outer - inner, line);
  }
}

/** The floor ring around someone's feet (screen x, y). Drawn before tags and bubbles. */
export function drawBeaconRing(ctx: CanvasRenderingContext2D, x: number, y: number, dpr: number, now: number, colour: string = NEEDS_YOU): void {
  const m = beaconMetrics(dpr, now);
  const cx = Math.round(x);
  const cy = Math.round(y);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = INK;
  ring(ctx, cx, cy + m.line, m.rx, m.ry, m.line);
  ctx.globalAlpha = 1;
  ctx.fillStyle = colour;
  ring(ctx, cx, cy, m.rx, m.ry, m.line);
  ctx.restore();
}

/** The raised hand over the head (screen x and head top), with an ink outline and a little hop. */
/** `urgent`: kept waiting a long time, so the hand hops twice as fast (UI-F03). */
export function drawBeaconHand(ctx: CanvasRenderingContext2D, x: number, headY: number, dpr: number, now: number, urgent = false): void {
  const m = beaconMetrics(dpr);
  const [box] = beaconBoxes(dpr, x, headY);
  const hop = Math.floor(now / (urgent ? PULSE_MS / 2 : PULSE_MS)) % 2 === 0 ? 0 : m.px;
  const left = box!.x + m.px;
  const top = box!.y + m.px - hop;
  const lit: Array<[number, number]> = [];
  HAND.forEach((row, ry) => [...row].forEach((bit, rx) => bit === '1' && lit.push([left + rx * m.px, top + ry * m.px])));
  ctx.fillStyle = INK;
  for (const [px, py] of lit) ctx.fillRect(px - m.px, py - m.px, m.px * 3, m.px * 3);
  ctx.fillStyle = NEEDS_YOU;
  for (const [px, py] of lit) ctx.fillRect(px, py, m.px, m.px);
}
