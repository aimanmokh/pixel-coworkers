import { drawBaked, type Bounds } from './baked';
import { PLATE_FOOT, plateLines, plateSize } from '../core/room-plates';
import type { RoomSign } from '../core/room-signs';
import { isoPoint, type Item } from './iso-proj';
import { shownSigns } from './shown-plan';
import { GLYPH_H, textPixels, textWidth } from './pixel-font';
import { TINY_ADVANCE, tinyPixels, tinyWidth } from './tiny-font';

/**
 * Room names painted on the floor (docs/JUDGE-REVIEW.md B3): tone-on-tone capitals in the pixel
 * font, sheared 2:1 so they lie along one of the room's floor axes, a shade darker than the floor.
 * They sit in the cached floor layer, under furniture and people, so they label a room without
 * competing with the name tags; core/room-signs puts them only where nothing stands over them.
 * A room with no such spot gets a small name plate on the wall by its door instead (PPL-03).
 */

/** Multiplied onto the floor: about 80% of the floor's own value, a little violet (the shadow hue). */
const TONE = '#cbc2d8';
const LIGHT = 'rgba(255,250,242,0.22)';
/** Tiny letters are a third the weight of the big ones: a deeper tone keeps them as legible. */
const TINY_TONE = '#aea2c2';

/**
 * Screen pixels of `text` laid on the floor centred at (cx, cy). Along x each column drops half a
 * pixel per pixel across; along y it climbs (the words read up the floor toward the back).
 */
export function decalPixels(text: string, cx: number, cy: number, scale: number, axis: 'x' | 'y' = 'x'): Array<[number, number]> {
  const w = textWidth(text) * scale;
  const slope = axis === 'x' ? 1 : -1;
  const x0 = Math.round(cx - w / 2);
  const y0 = Math.round(cy - (GLYPH_H * scale) / 2 - (slope * w) / 4);
  const out: Array<[number, number]> = [];
  for (const [px, py] of textPixels(text, 0, 0, scale)) {
    for (let dx = 0; dx < scale; dx++) {
      const col = px + dx;
      for (let dy = 0; dy < scale; dy++) out.push([x0 + col, y0 + py + dy + slope * Math.floor(col / 2)]);
    }
  }
  return out;
}

/** Two short lines of the tiny font on the floor, centred at (cx, cy), each glyph stepped along the floor's slope. */
export function tinyDecalPixels(name: string, cx: number, cy: number, axis: 'x' | 'y'): Array<[number, number]> {
  const lines = plateLines(name);
  const w = Math.max(...lines.map(tinyWidth));
  const h = lines.length * 6 - 1;
  const slope = axis === 'x' ? 1 : -1;
  const left = Math.round(cx - w / 2);
  const top = Math.round(cy - h / 2);
  const drop = (col: number): number => slope * (Math.floor(col / 2) - Math.floor(w / 4));
  return lines.flatMap((line, i) => {
    const start = Math.floor((w - tinyWidth(line)) / 2);
    return tinyPixels(line).map(([px, py]): [number, number] => [left + start + px, top + i * 6 + py + drop(start + Math.floor(px / TINY_ADVANCE) * TINY_ADVANCE)]);
  });
}

/** Screen pixels of a floor sign (big, small or tiny letters); none for a wall plate. */
export function signPixels(sign: RoomSign): Array<[number, number]> {
  const [cx, cy] = isoPoint(sign.x, sign.y);
  if (sign.kind === 'tiny') return tinyDecalPixels(sign.name, cx, cy, sign.axis);
  return sign.kind === 'floor' ? decalPixels(sign.name.toUpperCase(), cx, cy, sign.scale, sign.axis) : [];
}

/** Paint every room's floor name (into the cached backdrop, after the floor tiles). */
export function drawRoomDecals(g: CanvasRenderingContext2D): void {
  for (const sign of shownSigns()) {
    const pts = signPixels(sign);
    if (pts.length === 0) continue;
    g.save();
    g.fillStyle = LIGHT;
    for (const [x, y] of pts) g.fillRect(x, y + 1, 1, 1);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = sign.kind === 'tiny' ? TINY_TONE : TONE;
    for (const [x, y] of pts) g.fillRect(x, y, 1, 1);
    g.restore();
  }
}

const PLATE = { face: '#3b3448', rim: '#5d536c', under: '#221d2a', ink: '#f3e7cf' } as const;

export interface PlatePixels {
  /** Plate columns: x, top y and height. */
  readonly columns: Array<readonly [x: number, y: number, h: number]>;
  readonly ink: Array<[number, number]>;
  /** A plate hung over the cut-away wall's top hangs from two rods: x, top y and length. */
  readonly rods: Array<readonly [x: number, y: number, h: number]>;
}

/** A high plate's rods reach this far up (px), toward the ceiling the cut-away view leaves out. */
const ROD_PX = 6;

/** A name plate's pixels on a wall face, its foot centred at (fx, fy), stepped along the face's slope. */
export function platePixels(name: string, fx: number, fy: number, axis: 'x' | 'y', foot = PLATE_FOOT): PlatePixels {
  const { w, h } = plateSize(name);
  const slope = axis === 'x' ? 1 : -1;
  const left = Math.round(fx - w / 2);
  const top = Math.round(fy) - foot - h;
  const drop = (col: number): number => slope * (Math.floor(col / 2) - Math.floor(w / 4));
  const columns = Array.from({ length: w }, (_, c) => [left + c, top + drop(c), h] as const);
  const ink: Array<[number, number]> = [];
  plateLines(name).forEach((line, i) => {
    const start = Math.floor((w - tinyWidth(line)) / 2);
    for (const [px, py] of tinyPixels(line)) {
      const glyphCol = start + Math.floor(px / TINY_ADVANCE) * TINY_ADVANCE;
      ink.push([left + start + px, top + 2 + i * 6 + py + drop(glyphCol)]);
    }
  });
  const rods = foot > PLATE_FOOT ? [2, w - 3].map((c) => [left + c, top + drop(c) - ROD_PX, ROD_PX] as const) : [];
  return { columns, ink, rods };
}

function drawPlate(ctx: CanvasRenderingContext2D, sign: RoomSign): void {
  const [fx, fy] = isoPoint(sign.x, sign.y);
  const pixels = platePixels(sign.name, fx, fy, sign.axis, sign.foot);
  drawBaked(ctx, `plate|${sign.name}|${sign.axis}|${sign.foot}`, plateBounds(pixels), (g) => paintPlate(g, pixels));
}

function plateBounds({ columns, ink, rods }: PlatePixels): Bounds {
  const xs = [...columns.map((c) => c[0]), ...ink.map((p) => p[0]), ...rods.map((r) => r[0])];
  const tops = [...columns.map((c) => c[1]), ...ink.map((p) => p[1]), ...rods.map((r) => r[1])];
  const bottoms = [...columns.map((c) => c[1] + c[2] + 1), ...ink.map((p) => p[1] + 1), ...rods.map((r) => r[1] + r[2])];
  return { x0: Math.min(...xs), y0: Math.min(...tops), x1: Math.max(...xs) + 1, y1: Math.max(...bottoms) };
}

function paintPlate(g: CanvasRenderingContext2D, { columns, ink, rods }: PlatePixels): void {
  g.fillStyle = PLATE.under;
  for (const [x, y, h] of rods) g.fillRect(x, y, 1, h);
  for (const [x, y, h] of columns) {
    g.fillStyle = PLATE.face;
    g.fillRect(x, y, 1, h);
    g.fillStyle = PLATE.rim;
    g.fillRect(x, y, 1, 1);
    g.fillStyle = PLATE.under;
    g.fillRect(x, y + h, 1, 1);
  }
  g.fillStyle = PLATE.ink;
  for (const [x, y] of ink) g.fillRect(x, y, 1, 1);
}

/** Name plates on the walls, as sortable items just in front of the wall face they hang on. */
export function roomPlateItems(): Item[] {
  return shownSigns().filter((s) => s.kind === 'plate').map((sign) => {
    const len = plateSize(sign.name).w / 32;
    const box = sign.axis === 'x' ? ([sign.x - len, sign.y, sign.x + len, sign.y + 0.04] as const) : ([sign.x, sign.y - len, sign.x + 0.04, sign.y + len] as const);
    return { depth: box[2] + box[3] - 1, box, draw: (g: CanvasRenderingContext2D) => drawPlate(g, sign) };
  });
}
