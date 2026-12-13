import { boundsOf } from '../layout-doc/orient';
import type { DocId, LayoutDoc, PieceDoc, Rect } from '../layout-doc/types';
import { expandPiece, pieceRect } from '../pieces';
import { addedErrors, quickIssues } from './live-check';
import { boxOf, duplicatePieces } from './ops';
import { rectTileList, tileKey, tilesOf } from './polygon';

type Offset = readonly [number, number];

/** How far apart Duplicate keeps the copies' chairs and spots from the originals', at most. */
const MAX_GAP = 2;
/** How many spots, nearest first, that pass the cheap floor check get the full office check when nothing beside the originals is free. */
const MAX_FULL_CHECKS = 40;

/**
 * Where Duplicate puts the copies (QA-23): beside the originals rather than on top of them. Sides
 * are tried right, below, left, above, first touching, then with the chairs and use spots clear of
 * each other and a tile further out each time; the first where the copies break nothing wins. When
 * none does (a desk in a full row, the glass pod), the nearest free spot anywhere in the building
 * that breaks nothing; else the first side where they at least stand clear on the floor, else just
 * to the right (the checks say why).
 */
export function duplicateOffset(doc: LayoutDoc, ids: readonly DocId[]): Offset {
  const pieces = doc.furniture.filter((p) => ids.includes(p.id));
  if (pieces.length === 0) return [1, 1];
  const sides = candidates(boxOf(pieces.map(pieceRect)), boxOf(pieces.flatMap(reach)));
  const clear = sides.filter((o) => quickFit(doc, ids, o));
  return clear.find((o) => fullFit(doc, ids, o)) ?? nearestFree(doc, ids, pieces) ?? clear[0] ?? sides[0]!;
}

/** Every offset that keeps the copies' box inside the building's bounds, nearest first. */
function offsetsNearestFirst(doc: LayoutDoc, box: Rect): Offset[] {
  const b = boundsOf(doc.footprint);
  const all: Offset[] = [];
  for (let dy = b.y0 - box.y; dy <= b.y1 - box.y - box.h + 1; dy++) {
    for (let dx = b.x0 - box.x; dx <= b.x1 - box.x - box.w + 1; dx++) if (dx !== 0 || dy !== 0) all.push([dx, dy]);
  }
  return all.sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1]));
}

/**
 * The nearest spot where the copies break nothing. A cheap test first (the copies and the tiles
 * people use round them on the floor, clear of every piece), then the full check on at most
 * MAX_FULL_CHECKS of the spots that pass it.
 */
function nearestFree(doc: LayoutDoc, ids: readonly DocId[], pieces: readonly PieceDoc[]): Offset | null {
  const floor = tilesOf(doc.footprint);
  const taken = new Set(doc.furniture.flatMap((p) => expandPiece(p).furniture.flatMap((f) => rectTileList(f.rect))).map(tileKey));
  const used = pieces.flatMap(reach).flatMap(rectTileList);
  const free = ([dx, dy]: Offset): boolean => used.every((t) => floor.has(tileKey({ x: t.x + dx, y: t.y + dy })) && !taken.has(tileKey({ x: t.x + dx, y: t.y + dy })));
  let checks = 0;
  for (const o of offsetsNearestFirst(doc, boxOf(pieces.map(pieceRect)))) {
    if (!free(o) || !quickFit(doc, ids, o)) continue;
    if (fullFit(doc, ids, o)) return o;
    if (++checks >= MAX_FULL_CHECKS) return null;
  }
  return null;
}

/** A piece's footprint plus the tiles people use round it (chairs, desk seat, station spots). */
function reach(p: PieceDoc): Rect[] {
  const e = expandPiece(p);
  const spots = [...e.seats, ...Object.values(e.slots).flat(), ...(e.desk ? [e.desk.seat] : [])];
  return [...e.furniture.map((f) => f.rect), ...spots.map((t) => ({ x: t.x, y: t.y, w: 1, h: 1 }))];
}

/** Touching footprints first, then the chairs' and spots' reach kept apart by 0 to MAX_GAP tiles. */
function candidates(box: Rect, used: Rect): Offset[] {
  const ring = (w: number, h: number): Offset[] => [[w, 0], [0, h], [-w, 0], [0, -h]];
  const all = [ring(box.w, box.h), ...Array.from({ length: MAX_GAP + 1 }, (_, gap) => ring(used.w + gap, used.h + gap))].flat();
  return all.filter((o, i) => all.findIndex((q) => q[0] === o[0] && q[1] === o[1]) === i);
}

function quickFit(doc: LayoutDoc, ids: readonly DocId[], [dx, dy]: Offset): boolean {
  const made = duplicatePieces(doc, ids, dx, dy);
  return quickIssues(made.doc, made.ids).length === 0;
}

function fullFit(doc: LayoutDoc, ids: readonly DocId[], [dx, dy]: Offset): boolean {
  return addedErrors(doc, duplicatePieces(doc, ids, dx, dy).doc).length === 0;
}
