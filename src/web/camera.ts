/**
 * The iso camera: whole-number zoom so pixel art stays sharp, and when the
 * building is bigger than the view it crops and follows the action instead
 * of shrinking into a blur. Pure functions so they can be tested headless.
 */

export const ZOOMS: readonly number[] = [0.5, 1, 2, 3, 4];

/** Zoom setting that shows the whole office, shrinking below 1x if it must. */
export const FIT = -1;

/** Zoom to draw at. `chosen` 0 means auto: the largest whole zoom that fits, and never below 1x; FIT shows everything. */
export function cameraScale(stageW: number, stageH: number, contentW: number, contentH: number, chosen: number): number {
  if (chosen > 0) return chosen;
  const fit = Math.min(stageW / contentW, stageH / contentH);
  if (chosen === FIT) return fit >= 1 ? Math.floor(fit) : Math.max(0.25, Math.floor(fit * 8) / 8);
  return Math.max(1, Math.floor(fit));
}

function axis(stage: number, content: number, focus: number): number {
  if (content <= stage) return Math.floor((stage - content) / 2);
  const wanted = Math.round(stage / 2 - focus);
  return Math.max(stage - content, Math.min(0, wanted));
}

/** Where the content's top-left lands on the stage, centred on `focus` (content pixels × scale). */
export function frameOffset(stageW: number, stageH: number, contentW: number, contentH: number, scale: number, fx: number, fy: number): { ox: number; oy: number } {
  return {
    ox: axis(stageW, Math.round(contentW * scale), fx * scale),
    oy: axis(stageH, Math.round(contentH * scale), fy * scale),
  };
}

/** The next zoom level up (+1) or down (-1) from the scale being shown now. */
export function stepZoom(current: number, dir: 1 | -1): number {
  const i = ZOOMS.findIndex((z) => z >= current);
  const at = i === -1 ? ZOOMS.length - 1 : i;
  return ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, at + dir))]!;
}
