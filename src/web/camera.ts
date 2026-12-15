/**
 * The iso camera, as pure maths so it can be tested headless.
 *
 * Auto mode frames the building plus one tile of pavement and follows whoever you jump to. Any
 * manual zoom or pan switches to Manual, where the camera stays put: wheel zoom keeps the point
 * under the cursor fixed, drags move the scene with the pointer, and the building can never be
 * panned off screen. Scales may be fractional; the renderer keeps pixels crisp (camera-view.ts).
 */

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface Cam {
  readonly mode: 'auto' | 'manual';
  /** Screen pixels per scene pixel (device pixels). */
  readonly scale: number;
  /** The scene point at the centre of the stage. */
  readonly cx: number;
  readonly cy: number;
}

export const MIN_SCALE = 0.5;
export const MAX_SCALE = 6;
/** Movement before a press counts as a drag rather than a click. */
export const DRAG_PX = 4;

const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);
export const clampScale = (s: number): number => clamp(s, MIN_SCALE, MAX_SCALE);

/** The largest scale at which `frame` fits the stage. */
export function fitScale(stageW: number, stageH: number, frame: Rect): number {
  return clampScale(Math.min(stageW / frame.w, stageH / frame.h));
}

/** Stage pixels covered by panels on each side: the layout editor's chrome, a page overlay such as the welcome, the drawer (visible-stage.ts). */
export interface Insets {
  readonly l: number;
  readonly t: number;
  readonly r: number;
  readonly b: number;
}

/** Below this share of the stage left free, framing ignores the panels and uses the whole stage (the office would be a speck). */
const MIN_FREE = 0.25;

const NO_INSETS: Insets = { l: 0, t: 0, r: 0, b: 0 };

/** The panels' insets, or none when they would leave too little of the stage to frame anything in. */
export function usableInsets(stageW: number, stageH: number, insets: Insets): Insets {
  const free = stageW - insets.l - insets.r >= stageW * MIN_FREE && stageH - insets.t - insets.b >= stageH * MIN_FREE;
  return free ? insets : NO_INSETS;
}

/** Fit `frame` in the part of the stage the panels leave free, centred in that part. */
export function fitWithin(stageW: number, stageH: number, insets: Insets, frame: Rect): { scale: number; cx: number; cy: number } {
  const box = usableInsets(stageW, stageH, insets);
  const scale = fitScale(stageW - box.l - box.r, stageH - box.t - box.b, frame);
  return { scale, cx: frame.x + frame.w / 2 - (box.l - box.r) / 2 / scale, cy: frame.y + frame.h / 2 - (box.t - box.b) / 2 / scale };
}

/** `r` grown by the panels' insets (stage pixels at `scale`): what lies under the panels may be off the scene. */
export function growBy(r: Rect, insets: Insets, scale: number): Rect {
  return { x: r.x - insets.l / scale, y: r.y - insets.t / scale, w: r.w + (insets.l + insets.r) / scale, h: r.h + (insets.t + insets.b) / scale };
}

/**
 * `r` reaching `by` further out on every side. The layout editor clamps against this: there the
 * camera only has to keep its centre over the building, so neither a zoom (R3) nor a panel that
 * grows or collapses (R1) pushes the view to hide sky or pavement beyond the scene's edge.
 */
export function openAround(r: Rect, by: number): Rect {
  return { x: r.x - by, y: r.y - by, w: r.w + 2 * by, h: r.h + 2 * by };
}

/**
 * How far out the camera may zoom: until the scene is as wide as the stage (further shows the bare
 * page beside it), but always far enough to take in the fit framing.
 */
export function lowestScale(stageW: number, scene: Rect, fit: number): number {
  return clampScale(Math.min(stageW / scene.w, fit));
}

/** Where the scene's top-left lands on the stage, on whole pixels. */
export function offsetOf(c: Cam, stageW: number, stageH: number): { ox: number; oy: number } {
  return { ox: Math.round(stageW / 2 - c.cx * c.scale), oy: Math.round(stageH / 2 - c.cy * c.scale) };
}

/** The camera centre that puts scene point `p` in the middle of `visible` (stage device px), not of the whole stage. */
export function followCentre(p: readonly [number, number], scale: number, stageW: number, stageH: number, visible: Rect): [number, number] {
  const dx = stageW / 2 - (visible.x + visible.w / 2);
  const dy = stageH / 2 - (visible.y + visible.h / 2);
  return [p[0] + dx / scale, p[1] + dy / scale];
}

/** Zoom by `factor` keeping the scene point under stage pixel (px, py) where it is. */
export function zoomAbout(c: Cam, factor: number, px: number, py: number, stageW: number, stageH: number): Cam {
  const scale = clampScale(c.scale * factor);
  const ux = c.cx + (px - stageW / 2) / c.scale;
  const uy = c.cy + (py - stageH / 2) / c.scale;
  return { mode: 'manual', scale, cx: ux - (px - stageW / 2) / scale, cy: uy - (py - stageH / 2) / scale };
}

/** Drag the scene by a stage-pixel movement. */
export function panBy(c: Cam, dx: number, dy: number): Cam {
  return { mode: 'manual', scale: c.scale, cx: c.cx - dx / c.scale, cy: c.cy - dy / c.scale };
}

function axis(centre: number, half: number, lo: number, hi: number, keepLo: number, keepHi: number, end: boolean): number {
  const kept = clamp(centre, keepLo, keepHi);
  if (hi - lo <= half * 2) return end ? hi - half : (lo + hi) / 2;
  return clamp(kept, lo + half, hi - half);
}

/**
 * Keep the stage centre over the building, and never show past the scene's edge where the scene is
 * bigger than the stage. Where it is smaller, it is centred across and sits on the bottom edge, so
 * the spare room is above it, where the sky's flat top colour continues it seamlessly.
 */
export function clampCentre(c: Cam, stageW: number, stageH: number, scene: Rect, building: Rect): Cam {
  const hw = stageW / 2 / c.scale;
  const hh = stageH / 2 / c.scale;
  return {
    ...c,
    cx: axis(c.cx, hw, scene.x, scene.x + scene.w, building.x, building.x + building.w, false),
    cy: axis(c.cy, hh, scene.y, scene.y + scene.h, building.y, building.y + building.h, true),
  };
}

/** `r` grown just enough to take in these points: where the stage centre may go while following someone outside the building. */
export function takingIn(r: Rect, points: readonly (readonly [number, number])[]): Rect {
  const x0 = Math.min(r.x, ...points.map((p) => p[0]));
  const y0 = Math.min(r.y, ...points.map((p) => p[1]));
  const x1 = Math.max(r.x + r.w, ...points.map((p) => p[0]));
  const y1 = Math.max(r.y + r.h, ...points.map((p) => p[1]));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function passedThreshold(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) >= DRAG_PX;
}

/** Zoom factor for one wheel event: pinch gestures (ctrl+wheel) send small deltas, so they count more. */
export function wheelFactor(deltaY: number, pinch: boolean): number {
  return Math.exp(-deltaY * (pinch ? 0.01 : 0.0018));
}

/** Back to Auto: the fit framing. */
export function toAuto(_c: Cam, fit: { readonly scale: number; readonly cx: number; readonly cy: number }): Cam {
  return { mode: 'auto', scale: fit.scale, cx: fit.cx, cy: fit.cy };
}

/* ------------------------------------------------------------------ legacy whole-zoom helpers (kept for the tests and the layout editor) */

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

function legacyAxis(stage: number, content: number, focus: number): number {
  if (content <= stage) return Math.floor((stage - content) / 2);
  const wanted = Math.round(stage / 2 - focus);
  return Math.max(stage - content, Math.min(0, wanted));
}

/** Where the content's top-left lands on the stage, centred on `focus` (content pixels × scale). */
export function frameOffset(stageW: number, stageH: number, contentW: number, contentH: number, scale: number, fx: number, fy: number): { ox: number; oy: number } {
  return {
    ox: legacyAxis(stageW, Math.round(contentW * scale), fx * scale),
    oy: legacyAxis(stageH, Math.round(contentH * scale), fy * scale),
  };
}

/** The next zoom level up (+1) or down (-1) from the scale being shown now. */
export function stepZoom(current: number, dir: 1 | -1): number {
  const i = ZOOMS.findIndex((z) => z >= current);
  const at = i === -1 ? ZOOMS.length - 1 : i;
  return ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, at + dir))]!;
}

/** How close the camera comes when it follows someone you clicked: about 2.2x the fit, within limits. */
export const FOLLOW_ZOOM = 2.2;
/** How far a follow may zoom, as a multiple of the fit: out to the whole building, in to a close-up. */
const FOLLOW_ZOOM_MIN = 1;
const FOLLOW_ZOOM_MAX = 8;
export function followScale(fit: number, zoom = FOLLOW_ZOOM): number {
  return clampScale(fit * zoom);
}

/** The follow zoom after a wheel, pinch or key step (`factor`), kept between the fit and a close-up. */
export function nextFollowZoom(zoom: number, factor: number): number {
  return Math.min(FOLLOW_ZOOM_MAX, Math.max(FOLLOW_ZOOM_MIN, zoom * factor));
}

/** One easing step from `from` toward `to`; `k` is the share of the gap covered this frame (0..1). */
export function easeTo(from: number, to: number, k: number): number {
  return k >= 1 ? to : from + (to - from) * k;
}
