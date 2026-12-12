import { insideFloor } from '../core/building';
import { COLS, ROWS } from '../core/office';
import { isoPoint, ISO_H, ISO_W, WALL_H } from './iso-proj';
import { pixelPoly } from './iso-pixel';

/**
 * Air and light over the whole scene: a haze where the ground meets the sky (no hard horizon),
 * a soft vignette that melts the canvas edge into the page, and night lighting that keeps the
 * office lit (a light tint over the rooms) while the city outside goes properly dark.
 */

export const HORIZON = 150;
const PAGE_INK = '20,17,27';
const NIGHT = '14,16,44';
const NIGHT_OUTSIDE = 0.52;
const NIGHT_INSIDE = 0.12;

/** A band of sky-coloured haze over the far ground, fading out toward the viewer. */
export function drawHaze(ctx: CanvasRenderingContext2D, skyLow: string, night: boolean): void {
  const g = ctx.createLinearGradient(0, HORIZON - 6, 0, HORIZON + 70);
  g.addColorStop(0, withAlpha(skyLow, night ? 0.5 : 0.75));
  g.addColorStop(0.35, withAlpha(skyLow, night ? 0.2 : 0.3));
  g.addColorStop(1, withAlpha(skyLow, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, HORIZON - 6, ISO_W, 76);
}

/** `rgb(r,g,b)` or `#rrggbb` with an alpha. */
export function withAlpha(colour: string, a: number): string {
  const m = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(colour);
  if (m) return `rgba(${m[1]},${m[2]},${m[3]},${a})`;
  const n = parseInt(colour.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

let vignette: HTMLCanvasElement | null = null;

/** Darken the canvas edges into the page colour, so the scene sits in the page instead of on it. */
export function drawVignette(ctx: CanvasRenderingContext2D): void {
  if (!vignette) {
    vignette = document.createElement('canvas');
    vignette.width = ISO_W;
    vignette.height = ISO_H;
    const g = vignette.getContext('2d')!;
    const [cx, cy] = isoPoint(COLS / 2, ROWS / 2 + 2);
    const r = Math.hypot(ISO_W, ISO_H) / 2;
    const grad = g.createRadialGradient(cx, cy, r * 0.42, cx, cy, r * 0.98);
    grad.addColorStop(0, `rgba(${PAGE_INK},0)`);
    grad.addColorStop(0.4, `rgba(${PAGE_INK},0.3)`);
    grad.addColorStop(0.75, `rgba(${PAGE_INK},0.78)`);
    grad.addColorStop(1, `rgba(${PAGE_INK},1)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, ISO_W, ISO_H);
    featherEdges(g);
  }
  ctx.drawImage(vignette, 0, 0);
}

const FEATHER = 56;

/** Fade all four canvas edges fully into the page colour, so no edge of the picture is a hard line. */
function featherEdges(g: CanvasRenderingContext2D): void {
  const edge = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number): void => {
    const grad = g.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, `rgba(${PAGE_INK},1)`);
    grad.addColorStop(1, `rgba(${PAGE_INK},0)`);
    g.fillStyle = grad;
    g.fillRect(rx, ry, rw, rh);
  };
  edge(0, 0, 0, FEATHER, 0, 0, ISO_W, FEATHER);
  edge(0, ISO_H, 0, ISO_H - FEATHER, 0, ISO_H - FEATHER, ISO_W, FEATHER);
  edge(0, 0, FEATHER, 0, 0, 0, FEATHER, ISO_H);
  edge(ISO_W, 0, ISO_W - FEATHER, 0, ISO_W - FEATHER, 0, FEATHER, ISO_H);
}

/** A light veil of air over the ground, so the lawn and street sit back behind the office. */
export function drawGroundVeil(ctx: CanvasRenderingContext2D, skyLow: string, night: boolean): void {
  if (night) return;
  ctx.fillStyle = withAlpha(skyLow, 0.16);
  ctx.fillRect(0, HORIZON, ISO_W, ISO_H - HORIZON);
}

const night = { outside: null as HTMLCanvasElement | null, inside: null as HTMLCanvasElement | null, key: '' };

/** Every floor tile as a column up to the back-wall height: the part of the picture that is indoors. */
function drawIndoorMask(g: CanvasRenderingContext2D, fill: string): void {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!insideFloor(x, y)) continue;
      const a = isoPoint(x, y);
      const b = isoPoint(x + 1, y);
      const c = isoPoint(x + 1, y + 1);
      const d = isoPoint(x, y + 1);
      pixelPoly(g, [[a[0], a[1] - WALL_H], [b[0], b[1] - WALL_H], b, c, d, [d[0], d[1] - WALL_H]], fill);
    }
  }
}

function tintLayers(key: string): { outside: HTMLCanvasElement; inside: HTMLCanvasElement } {
  if (night.key !== key || !night.outside || !night.inside) {
    const make = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
      const c = document.createElement('canvas');
      c.width = ISO_W;
      c.height = ISO_H;
      return [c, c.getContext('2d')!];
    };
    const [outside, og] = make();
    og.fillStyle = `rgba(${NIGHT},${NIGHT_OUTSIDE})`;
    og.fillRect(0, 0, ISO_W, ISO_H);
    og.globalCompositeOperation = 'destination-out';
    drawIndoorMask(og, '#000');
    const [inside, ig] = make();
    drawIndoorMask(ig, `rgb(${NIGHT})`);
    night.outside = outside;
    night.inside = inside;
    night.key = key;
  }
  return { outside: night.outside, inside: night.inside };
}

/** Night: the city dark, the office a lit box in it. `key` changes when the building outline does. */
export function drawNightTint(ctx: CanvasRenderingContext2D, key: string): void {
  const { outside, inside } = tintLayers(key);
  ctx.drawImage(outside, 0, 0);
  ctx.save();
  ctx.globalAlpha = NIGHT_INSIDE;
  ctx.drawImage(inside, 0, 0);
  ctx.restore();
}
