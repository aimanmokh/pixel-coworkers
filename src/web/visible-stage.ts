import type { Rect } from './camera';

/**
 * The part of the stage left in view once the page's panels sit over it: the session drawer down
 * the right-hand side, and across the top the "needs you" banner or the minimised drawer bar.
 * The camera centres a followed agent in it (camera.ts followCentre), the banner centres itself
 * over it, and the talk box stays inside it.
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
  return visibleArea(box, [...shown('#drawer'), ...shown('.needs-banner')]);
}

/** The same, in stage device pixels from the stage's top-left (what the camera works in). */
export function visibleStageRect(stage: HTMLCanvasElement): Rect {
  const box = stage.getBoundingClientRect();
  const v = visibleStage(stage);
  const k = box.width > 0 ? stage.width / box.width : 1;
  return { x: (v.left - box.left) * k, y: (v.top - box.top) * k, w: (v.right - v.left) * k, h: (v.bottom - v.top) * k };
}
