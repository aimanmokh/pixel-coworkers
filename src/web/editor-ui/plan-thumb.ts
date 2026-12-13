import { boundsOf } from '../../core/layout-doc/orient';
import type { LayoutDoc } from '../../core/layout-doc/types';
import { pieceRect } from '../../core/pieces';
import { FLOOR_FINISHES } from '../../core/plan-derive';

/** Tiles across and down a thumbnail of `doc` takes: the building and a tile of margin round it. */
function spanOf(doc: LayoutDoc): readonly [number, number] {
  const b = boundsOf(doc.footprint);
  return [b.x1 - b.x0 + 3, b.y1 - b.y0 + 3];
}

/** The largest whole pixels per tile at which every one of `docs` fits `maxW` x `maxH`: one scale for a gallery, so sizes compare (QA-46). */
export function thumbScale(docs: readonly LayoutDoc[], maxW: number, maxH: number): number {
  const fit = (d: LayoutDoc): number => {
    const [cols, rows] = spanOf(d);
    return Math.floor(Math.min(maxW / cols, maxH / rows));
  };
  return Math.max(1, Math.min(...docs.map(fit)));
}

/**
 * A small top-down picture of a layout for the template gallery: the building, its rooms in their
 * floor colours, walls, furniture as dark blocks and the entrance in amber. Drawn on a canvas at a
 * whole number of pixels per tile (`k`, by default the largest that fits), so it stays crisp like the office.
 */
export function planThumb(doc: LayoutDoc, maxW: number, maxH: number, k = thumbScale([doc], maxW, maxH)): HTMLCanvasElement {
  const b = boundsOf(doc.footprint);
  const [cols, rows] = spanOf(doc);
  const c = document.createElement('canvas');
  Object.assign(c, { width: cols * k, height: rows * k });
  c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d');
  if (!g) return c;
  const box = (x: number, y: number, w: number, h: number, colour: string): void => {
    g.fillStyle = colour;
    g.fillRect((x - b.x0 + 1) * k, (y - b.y0 + 1) * k, w * k, h * k);
  };
  for (const r of doc.footprint) box(r.x - 0.5, r.y - 0.5, r.w + 1, r.h + 1, '#3a3550');
  for (const r of doc.footprint) box(r.x, r.y, r.w, r.h, '#d8d2c4');
  for (const room of doc.rooms) for (const r of room.rects) box(r.x, r.y, r.w, r.h, room.colour ?? FLOOR_FINISHES[room.floor] ?? '#cfc6b4');
  for (const w of doc.walls) box(w.x, w.y, w.axis === 'x' ? w.len : 1, w.axis === 'y' ? w.len : 1, w.kind === 'wall' ? '#4a4360' : '#8fb8c9');
  for (const d of doc.doorways) box(d.x, d.y, 1, 1, '#d8d2c4');
  for (const p of doc.furniture) {
    const r = pieceRect(p);
    box(r.x + 0.15, r.y + 0.15, r.w - 0.3, r.h - 0.3, 'rgba(28, 26, 38, 0.72)');
  }
  box(doc.entrance.x, doc.entrance.y + 0.4, 1, 1.1, '#ffb224');
  return c;
}
