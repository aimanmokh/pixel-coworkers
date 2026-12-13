import { insideFloor } from '../core/building';
import { COLS, ROWS, WALL_ROWS } from '../core/office';
import { drawSprite, hasSprite } from './atlas';
import { isoPoint, ISO_H, ISO_W, type Item } from './iso-proj';
import { shownPlan } from './shown-plan';
import { leftWindowAt } from './iso-shell';

/**
 * Lit window panes at night. The panes glow over the night ambient, so they are kept on their own
 * layer: each pane is drawn there in the wall's sort order, and whatever is drawn in front of it
 * later (a shelf, a person by the window) is cut out of that layer again, so a pane never shows
 * through furniture.
 */

/** Night pane keys of iso-window-x / -y: sky, stars and the far skyline, all lit warm. */
const PANE: Readonly<Record<string, string>> = { Q: '#ffd9a0', S: '#fff1c4', F: '#eab878' };
const PANE_ONLY: Readonly<Record<string, string>> = new Proxy({ ...PANE }, { get: (t, k: string) => t[k] ?? '#00000000' });

const EDGE_X = COLS - 1;
const FRONT_Y = ROWS - 1;

/**
 * The window bays of the backmost walls, by the same rules iso-shell uses to pick iso-window-x /
 * iso-window-y (plan windows on the back wall, leftWindowAt on the left wall), so a lit pane never
 * lands on solid wall or behind a bank of lockers.
 */
export function windowCells(): Array<{ x: number; y: number; axis: 'x' | 'y' }> {
  const plan = shownPlan();
  const outdoor = (x: number, y: number): boolean => plan.rooms.some((r) => r.outdoor && [r.rect, ...(r.more ?? [])].some((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h));
  const cells: Array<{ x: number; y: number; axis: 'x' | 'y' }> = [];
  for (let y = WALL_ROWS; y < FRONT_Y; y++) {
    for (let x = 1; x < EDGE_X; x++) {
      if (!insideFloor(x, y) || outdoor(x, y)) continue;
      if (y === WALL_ROWS && !insideFloor(x, y - 1) && plan.windows.some((w) => x >= w.x && x < w.x + w.w)) cells.push({ x, y, axis: 'x' });
      if (x === 1 && !insideFloor(x - 1, y) && leftWindowAt(x, y)) cells.push({ x, y, axis: 'y' });
    }
  }
  return cells;
}

const panes = new WeakSet<Item>();
let layer: [HTMLCanvasElement, CanvasRenderingContext2D] | null = null;

function paneLayer(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  if (!layer) {
    const c = document.createElement('canvas');
    c.width = ISO_W;
    c.height = ISO_H;
    layer = [c, c.getContext('2d')!];
  }
  return layer;
}

/** One sortable item per lit pane, just in front of its wall. Empty by day. */
export function paneItems(night: boolean): Item[] {
  if (!night) return [];
  return windowCells().map(({ x, y, axis }) => {
    const box = axis === 'x' ? ([x, y - 0.1, x + 1, y] as const) : ([x - 0.1, y, x, y + 1] as const);
    const sprite = axis === 'x' ? 'iso-window-x' : 'iso-window-y';
    const item: Item = {
      depth: x + y - 0.6 + 0.001,
      box,
      draw: (g) => void (hasSprite(sprite) && drawSprite(g, sprite, ...isoPoint(x, y), { frame: 1, recolor: PANE_ONLY, recolorKey: 'lit-pane' })),
    };
    panes.add(item);
    return item;
  });
}

/** Anything this close to the back walls may stand in front of a pane. */
const nearBack = (i: Item): boolean => !!i.box && (i.box[1] < WALL_ROWS + 3 || i.box[0] < 4);

/**
 * Something that gives off light inside (a lamp head, a rack's LEDs), drawn on the lit layer at its
 * piece's place in the sort, so whatever stands in front of the piece cuts it out again.
 */
export function glowItem(draw: (g: CanvasRenderingContext2D) => void, depth: number, box: NonNullable<Item['box']>): Item {
  const item: Item = { depth, box, draw };
  panes.add(item);
  glows.add(item);
  return item;
}

const glows = new WeakSet<Item>();

type Rect = readonly [x0: number, y0: number, x1: number, y1: number];
/** How high above its footprint anything indoors can reach on screen, in px. */
const REACH_PX = 72;

/** The screen box a sorted item can paint into, generously. */
function screenRect(box: NonNullable<Item['box']>): Rect {
  const pts = [isoPoint(box[0], box[1]), isoPoint(box[2], box[1]), isoPoint(box[2], box[3]), isoPoint(box[0], box[3])];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [Math.min(...xs) - 2, Math.min(...ys) - REACH_PX, Math.max(...xs) + 2, Math.max(...ys) + 2];
}

const meets = (a: Rect, b: Rect): boolean => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/** Does this later item stand where it could cover a lit pane or glow drawn before it? */
function covers(i: Item, seenPane: boolean, lit: readonly Rect[]): boolean {
  if (seenPane && nearBack(i)) return true;
  if (!i.box || lit.length === 0) return false;
  const r = screenRect(i.box);
  return lit.some((l) => meets(r, l));
}

/** Draw the office's sorted items; at night lit panes and glows go to their own layer and are cut wherever something later covers them. */
export function drawOfficeItems(ctx: CanvasRenderingContext2D, items: readonly Item[], night: boolean): void {
  if (!night) return items.forEach((i) => i.draw(ctx));
  const [, g] = paneLayer();
  g.clearRect(0, 0, ISO_W, ISO_H);
  let seenPane = false;
  const lit: Rect[] = [];
  for (const i of items) {
    if (panes.has(i)) {
      g.globalCompositeOperation = 'source-over';
      i.draw(g);
      if (glows.has(i) && i.box) lit.push(screenRect(i.box));
      else seenPane = true;
      continue;
    }
    i.draw(ctx);
    if (!covers(i, seenPane, lit)) continue;
    g.globalCompositeOperation = 'destination-out';
    i.draw(g);
  }
  g.globalCompositeOperation = 'source-over';
}

/** The lit panes, over the night ambient. */
export function drawPanes(ctx: CanvasRenderingContext2D): void {
  if (layer) ctx.drawImage(layer[0], 0, 0);
}
