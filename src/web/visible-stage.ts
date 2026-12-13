import type { Insets, Rect } from './camera';
import { editorInsets } from './camera-insets';
import { stageCover } from './stage-cover';

/**
 * The part of the stage left in view once the page's panels sit over it: the session drawer down
 * the right-hand side, across the top the "needs you" banner or the minimised drawer bar, the
 * layout editor's panels round the edges (camera-insets.ts), and a page overlay such as the
 * first-run welcome (stage-cover.ts). It is the one notion of "what you can see" for all of them:
 * the camera centres a followed agent in it (camera.ts followCentre) and frames the office in it
 * while the editor or an overlay is up (camera.ts fitWithin), the banner centres itself over it,
 * and the talk box stays inside it.
 */

export interface Edges {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** A panel this tall (share of the stage) or taller is a side panel; shorter ones sit across the top. */
const SIDE_SHARE = 0.5;

const overlaps = (a: Edges, b: Edges): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The stage minus the panels over it. Pure. */
export function visibleArea(stage: Edges, covers: readonly Edges[]): Edges {
  let { left, top, right } = stage;
  const height = stage.bottom - stage.top;
  for (const c of covers.filter((c) => overlaps(c, stage))) {
    if (c.bottom - c.top >= height * SIDE_SHARE) {
      if (c.left + c.right > stage.left + stage.right) right = Math.min(right, c.left);
      else left = Math.max(left, c.right);
    } else if (c.top <= stage.top + height / 4) top = Math.max(top, c.bottom);
  }
  return { left, top, right, bottom: stage.bottom };
}

/** `area` with bands (pixels in from each edge of `stage`) taken off as well. Pure. */
export function cutBy(area: Edges, stage: Edges, bands: readonly Insets[]): Edges {
  return bands.reduce<Edges>((e, b) => ({
    left: Math.max(e.left, stage.left + b.l),
    top: Math.max(e.top, stage.top + b.t),
    right: Math.min(e.right, stage.right - b.r),
    bottom: Math.min(e.bottom, stage.bottom - b.b),
  }), area);
}

const edgesOf = (r: DOMRect): Edges => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });

function shown(selector: string): Edges[] {
  return [...document.querySelectorAll<HTMLElement>(selector)].filter((e) => !e.hidden).map((e) => edgesOf(e.getBoundingClientRect()));
}

/** What is in view of the stage, in page (CSS) pixels; also centres the "needs you" banner over it. */
export function visibleStage(stage: HTMLCanvasElement): Edges {
  const box = edgesOf(stage.getBoundingClientRect());
  const sides = visibleArea(box, shown('#drawer'));
  const banner = document.querySelector<HTMLElement>('.needs-banner');
  const host = banner?.offsetParent?.getBoundingClientRect().left ?? box.left;
  if (banner) banner.style.left = `${Math.round((sides.left + sides.right) / 2 - host)}px`;
  return cutBy(visibleArea(box, [...shown('#drawer'), ...shown('.needs-banner')]), box, overlays(stage));
}

/** The editor's panels and a page overlay, as bands in from the stage's edges (CSS px). */
function overlays(stage: HTMLCanvasElement): Insets[] {
  const c = stageCover();
  return [editorInsets(stage), ...(c ? [{ l: c.left, t: c.top, r: c.right, b: c.bottom }] : [])];
}

/** The same, in stage device pixels from the stage's top-left (what the camera works in). */
export function visibleStageRect(stage: HTMLCanvasElement): Rect {
  const box = stage.getBoundingClientRect();
  const v = visibleStage(stage);
  const k = box.width > 0 ? stage.width / box.width : 1;
  return { x: (v.left - box.left) * k, y: (v.top - box.top) * k, w: Math.max(0, v.right - v.left) * k, h: Math.max(0, v.bottom - v.top) * k };
}

/** How far in from each stage edge `visible` starts (stage device px): the panels' insets for framing. */
export function insetsOf(stageW: number, stageH: number, visible: Rect): Insets {
  return { l: visible.x, t: visible.y, r: stageW - visible.x - visible.w, b: stageH - visible.y - visible.h };
}
