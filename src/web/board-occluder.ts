import type { Item } from './iso-proj';
import { meets, screenRect, type Rect } from './screen-rect';
import { boardBox, peekBoardWriting, type Box } from './whiteboard-text';

/**
 * What stands in front of the whiteboard, without reading the scene back. Items are drawn in depth
 * order and the board is one of them; every item drawn after it that could reach the board's patch
 * of the scene is drawn again onto a small layer, so that layer holds exactly the pixels that cover
 * the board. The writing (whiteboard-ink) is cut by that layer, as it used to be cut by a mask read
 * back from the scene every frame (a GPU to CPU stall).
 */

interface Tracking {
  readonly box: Box;
  readonly rect: Rect;
  readonly layer: HTMLCanvasElement;
}

let tracking: Tracking | null = null;
let spare: HTMLCanvasElement | null = null;

const rectOf = (b: Box): Rect => [b.x, b.y, b.x + b.w, b.y + b.h];

/** Could this item, drawn after the board, paint over the board's patch? Items without a footprint might. */
export function couldCover(item: Pick<Item, 'box'>, patch: Rect): boolean {
  return !item.box || meets(screenRect(item.box), patch);
}

function layerFor(box: Box): HTMLCanvasElement {
  const c = spare ?? document.createElement('canvas');
  spare = c;
  if (c.width < box.w || c.height < box.h) [c.width, c.height] = [Math.max(c.width, box.w), Math.max(c.height, box.h)];
  c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
  return c;
}

/** Forget last frame's board: call before the sorted items are drawn. */
export function resetBoardOcclusion(): void {
  tracking = null;
}

/** Call after each sorted item has drawn: starts at the board's own item, then collects what is drawn over it. */
export function trackBoardOcclusion(item: Item): void {
  if (!tracking) {
    const p = peekBoardWriting();
    if (p) {
      const box = boardBox(p);
      tracking = { box, rect: rectOf(box), layer: layerFor(box) };
    }
    return;
  }
  if (!couldCover(item, tracking.rect)) return;
  const g = tracking.layer.getContext('2d')!;
  g.save();
  g.setTransform(1, 0, 0, 1, -tracking.box.x, -tracking.box.y);
  g.beginPath();
  g.rect(tracking.box.x, tracking.box.y, tracking.box.w, tracking.box.h);
  g.clip();
  item.draw(g);
  g.restore();
}

/** The layer of everything drawn over the board this frame (its top-left is the board's box), or null without a board. */
export function boardOcclusion(): { readonly layer: HTMLCanvasElement; readonly box: Box } | null {
  return tracking ? { layer: tracking.layer, box: tracking.box } : null;
}
