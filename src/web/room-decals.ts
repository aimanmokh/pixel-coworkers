import { ROOM_SIGNS } from '../core/building';
import { isoPoint } from './iso-proj';
import { GLYPH_H, textPixels, textWidth } from './pixel-font';
import { shownPlan } from './shown-plan';

/**
 * Room names painted on the floor (docs/JUDGE-REVIEW.md B3): tone-on-tone capitals in the pixel
 * font, sheared 2:1 so they lie along the room's x axis, a shade darker than the floor. They sit in
 * the cached floor layer, under furniture and people, so they label a room without competing with
 * the name tags. The pills stay for people only.
 */

/** Multiplied onto the floor: about 80% of the floor's own value, a little violet (the shadow hue). */
const TONE = '#cbc2d8';
const LIGHT = 'rgba(255,250,242,0.22)';

/** Screen pixels of `text` laid on the floor centred at (cx, cy): each column drops half a pixel per pixel across. */
export function decalPixels(text: string, cx: number, cy: number, scale: number): Array<[number, number]> {
  const w = textWidth(text) * scale;
  const x0 = Math.round(cx - w / 2);
  const y0 = Math.round(cy - (GLYPH_H * scale) / 2 - w / 4);
  const out: Array<[number, number]> = [];
  for (const [px, py] of textPixels(text, 0, 0, scale)) {
    for (let dx = 0; dx < scale; dx++) {
      const col = px + dx;
      for (let dy = 0; dy < scale; dy++) out.push([x0 + col, y0 + py + dy + Math.floor(col / 2)]);
    }
  }
  return out;
}

function roomWidth(name: string): number {
  const room = shownPlan().rooms.find((r) => r.name === name);
  return room ? room.rect.w : 6;
}

/** Paint every room's name onto the floor (into the cached backdrop, after the floor tiles). */
export function drawRoomDecals(g: CanvasRenderingContext2D): void {
  for (const sign of ROOM_SIGNS) {
    const text = sign.name.toUpperCase();
    const span = roomWidth(sign.name) * 16 - 8;
    const scale = textWidth(text) * 2 <= span ? 2 : 1;
    const [cx, cy] = isoPoint(sign.x + 0.5, sign.y + 0.5);
    const pts = decalPixels(text, cx, cy, scale);
    g.save();
    g.fillStyle = LIGHT;
    for (const [x, y] of pts) g.fillRect(x, y + 1, 1, 1);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = TONE;
    for (const [x, y] of pts) g.fillRect(x, y, 1, 1);
    g.restore();
  }
}
