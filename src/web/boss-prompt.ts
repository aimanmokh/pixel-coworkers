import type { BossView } from './boss-session';
import { figureHeadLift } from './people/pack-draw';
import { ADVANCE, drawPixelText } from './pixel-font';
import { toScreen, type View } from './overlay';

/**
 * The boss's "E: …" prompt, drawn on the screen layer with the name tags, so it keeps one readable
 * size at every zoom instead of growing with the scene.
 */

const PLATE = '#1c1a26';
const INK = '#f4efe1';
const ACCENT = '#f2c14e';
/** Font scale per device pixel: the same size as a name tag. */
const SCALE = 2;
/** The standing head point above the feet, before any pack scaling (as overlay.ts uses for bubbles). */
const HEAD_LIFT_PX = 30;
/** Gap between the plate and the head point, in font pixels. */
const GAP = 3;

export interface PromptBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly px: number;
}

/** The plate for `text` centred over a head point at (sx, sy) on screen. Pure. */
export function promptBox(sx: number, sy: number, text: string, dpr: number): PromptBox {
  const px = Math.max(1, Math.round(dpr * SCALE));
  const w = (text.length * ADVANCE + 3) * px;
  const h = 11 * px;
  return { x: Math.round(sx - w / 2), y: Math.round(sy - h - GAP * px), w, h, px };
}

/** No prompt while the talk box is open (the box already says what E did), or while pet hearts rise through its spot. */
export function quietWhileTalking<T extends { readonly prompt: string | null }>(boss: T | null, talking: boolean): T | null {
  return boss && talking && boss.prompt !== null ? { ...boss, prompt: null } : boss;
}

/** Draw the prompt over the boss, if E would do something now. */
export function drawBossPrompt(ctx: CanvasRenderingContext2D, v: View, boss: BossView | null | undefined): void {
  if (!boss?.prompt) return;
  const [sx, sy] = toScreen(v, boss.x, boss.y, figureHeadLift(HEAD_LIFT_PX));
  const b = promptBox(sx, sy, boss.prompt, v.dpr);
  ctx.fillStyle = PLATE;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = ACCENT;
  ctx.fillRect(b.x, b.y + b.h, b.w, b.px);
  drawPixelText(ctx, boss.prompt, b.x + 2 * b.px, b.y + 2 * b.px, b.px, INK, null);
}
