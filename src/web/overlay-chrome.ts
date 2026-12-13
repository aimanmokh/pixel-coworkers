import { FLOORS } from '../core/building';
import { TILE } from '../core/office';
import type { Box } from './bubble-layout';
import { toScreen, type View } from './overlay';
import { buildingHitTest, toCanvasBoxes } from './overlay-place';
import { WALL_H } from './iso-proj';

/**
 * What the screen layer must keep clear of besides its own boxes: the page's controls floating over
 * the stage (the camera badge, the drawer, the away card), and the building itself for the terminal
 * pop-up, which belongs over open sky or lawn.
 */

/** Page controls over the stage that bubbles must not slide under (PPL-05), with the "needs you" banner, the open header popovers and the boss talk box. */
export const STAGE_CONTROLS: readonly string[] = [
  '#camera-mode',
  '#drawer:not([hidden])',
  '#away:not([hidden])',
  '#pack-notice:not([hidden])',
  '.needs-banner:not([hidden])',
  '#scene-panel:not([hidden])',
  '#mixer:not([hidden])',
  '.talk-box:not([hidden])',
];

/** The page controls over the stage, as canvas boxes; none outside a browser. */
export function pageControls(canvas: HTMLCanvasElement): Box[] {
  if (typeof document === 'undefined' || !canvas.getBoundingClientRect) return [];
  const rects = STAGE_CONTROLS.flatMap((sel) => [...document.querySelectorAll<HTMLElement>(sel)].map((e) => e.getBoundingClientRect()));
  return toCanvasBoxes(rects, canvas.getBoundingClientRect(), canvas.width);
}

let cached: { key: string; test: (x: number, y: number) => boolean } | null = null;

/** Is a screen point over the building (its floor, or a wall rising from it)? Cached per view. */
export function buildingTest(v: View): (x: number, y: number) => boolean {
  const plan = FLOORS[0];
  const key = `${v.scale}|${v.ox}|${v.oy}|${plan?.outline.length ?? 0}`;
  if (cached?.key === key) return cached.test;
  const quads = (plan?.outline ?? []).map((r) =>
    [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]].map(([x, y]) => toScreen(v, x! * TILE, y! * TILE)),
  );
  const test = buildingHitTest(quads, WALL_H * v.scale);
  cached = { key, test };
  return test;
}
