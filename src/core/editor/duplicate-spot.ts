import type { DocId, LayoutDoc, PieceDoc, Rect } from '../layout-doc/types';
import { expandPiece, pieceRect } from '../pieces';
import { addedErrors, quickIssues } from './live-check';
import { boxOf, duplicatePieces } from './ops';

type Offset = readonly [number, number];

/** How far apart Duplicate keeps the copies' chairs and spots from the originals', at most. */
const MAX_GAP = 2;

/**
 * Where Duplicate puts the copies (QA-23): beside the originals rather than on top of them. Sides
 * are tried right, below, left, above, first touching, then with the chairs and use spots clear of
 * each other and a tile further out each time; the first where the copies break nothing wins, else
 * the first where they at least stand clear on the floor, else just to the right (the checks say why).
 */
export function duplicateOffset(doc: LayoutDoc, ids: readonly DocId[]): Offset {
  const pieces = doc.furniture.filter((p) => ids.includes(p.id));
  if (pieces.length === 0) return [1, 1];
  const sides = candidates(boxOf(pieces.map(pieceRect)), boxOf(pieces.flatMap(reach)));
  const clear = sides.filter((o) => quickFit(doc, ids, o));
  return clear.find((o) => fullFit(doc, ids, o)) ?? clear[0] ?? sides[0]!;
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
