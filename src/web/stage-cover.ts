/**
 * The part of the stage a page overlay hides (the first-run welcome's dialog). The overlay sets it
 * while it is open and clears it after; visible-stage.ts takes it off the visible stage, so the Auto
 * camera frames the office in what is left.
 */

/** Stage pixels hidden behind a page overlay, from each edge. */
export interface Cover {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

let current: Cover | null = null;

export function setStageCover(c: Cover | null): void {
  current = c;
}

/** In CSS pixels of the stage element, or null. */
export function stageCover(): Cover | null {
  return current;
}

const NONE: Cover = { top: 0, right: 0, bottom: 0, left: 0 };

/** What `over` hides of `stage` (both in page pixels), as one edge band: the one that leaves the most free. */
export function coverOf(stage: Box, over: Box): Cover | null {
  if (over.right <= stage.left || over.left >= stage.right || over.bottom <= stage.top || over.top >= stage.bottom) return null;
  const w = stage.right - stage.left;
  const h = stage.bottom - stage.top;
  const bands: Cover[] = [
    { ...NONE, bottom: stage.bottom - Math.max(over.top, stage.top) },
    { ...NONE, top: Math.min(over.bottom, stage.bottom) - stage.top },
    { ...NONE, left: Math.min(over.right, stage.right) - stage.left },
    { ...NONE, right: stage.right - Math.max(over.left, stage.left) },
  ];
  const free = (c: Cover): number => (w - c.left - c.right) * (h - c.top - c.bottom);
  return bands.reduce((best, c) => (free(c) > free(best) ? c : best));
}
