/**
 * The marker over whoever the camera follows: a small pixel chevron pointing down at their head,
 * in their shirt colour with a dark outline, bobbing gently. Pure geometry here; the overlay
 * paints it (and keeps tags and bubbles off its box).
 */

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Row widths of the chevron in art pixels, top to bottom. */
const ROWS = [11, 9, 7, 5, 3, 1] as const;
/** Art pixels between the chevron's tip and the head point: room for tall hair, so it never touches the head (PPL-13). */
const GAP = 4;
export const MARKER_BOB_PX = 2;
const BOB_MS = 900;

export function followMarker(x: number, headY: number, dpr: number, now: number): { rows: Rect[]; box: Rect } {
  const px = dpr;
  const bob = Math.round(((1 - Math.cos((now / BOB_MS) * Math.PI * 2)) / 2) * MARKER_BOB_PX) * px;
  const bottom = headY - GAP * px - bob;
  const top = bottom - ROWS.length * px;
  // Odd widths share one middle column, on the head's own column.
  const mid = Math.round(x);
  const rows = ROWS.map((w, i) => ({ x: mid - ((w - 1) / 2) * px, y: top + i * px, w: w * px, h: px }));
  const width = ROWS[0] * px;
  return { rows, box: { x: mid - ((ROWS[0] - 1) / 2) * px, y: top, w: width, h: ROWS.length * px } };
}

/** Paint the marker: an outline one pixel round each row, then the shirt colour. */
export function drawFollowMarker(ctx: CanvasRenderingContext2D, x: number, headY: number, dpr: number, now: number, colour: string): Rect {
  const m = followMarker(x, headY, dpr, now);
  ctx.fillStyle = '#1b1418';
  for (const r of m.rows) ctx.fillRect(r.x - dpr, r.y - dpr, r.w + 2 * dpr, r.h + 2 * dpr);
  ctx.fillStyle = colour;
  for (const r of m.rows) ctx.fillRect(r.x, r.y, r.w, r.h);
  return { x: m.box.x - dpr, y: m.box.y - dpr, w: m.box.w + 2 * dpr, h: m.box.h + 2 * dpr };
}
