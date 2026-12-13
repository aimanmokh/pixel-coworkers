import type { DocId, LayoutDoc, PieceDoc, Rect, Tile } from '../layout-doc/types';
import { pieceRect } from '../pieces';
import { addPieces, boxOf, newPieceIds, ridersOf } from './ops';

/**
 * The editor's clipboard: copied pieces kept as they were in the plan frame, with their box.
 * Pasting gives every copy a fresh id. A paste without a target lands one tile down and right of
 * the last one, so repeated Ctrl+V fans the copies out instead of stacking them.
 */

export interface Clip {
  readonly pieces: readonly PieceDoc[];
  /** The copied pieces' bounding box, where the next untargeted paste goes. */
  readonly box: Rect;
}

export interface Pasted {
  readonly doc: LayoutDoc;
  readonly ids: readonly DocId[];
  /** The clip to keep for the next paste (shifted one tile on). */
  readonly next: Clip;
}

/** Copy pieces (and what stands in a copied pod); null when none of the ids is a piece. */
export function copyPieces(doc: LayoutDoc, ids: readonly DocId[]): Clip | null {
  const wanted = new Set([...ids, ...ridersOf(doc, ids)]);
  const pieces = doc.furniture.filter((p) => wanted.has(p.id));
  return pieces.length === 0 ? null : { pieces, box: boxOf(pieces.map(pieceRect)) };
}

/** Where a paste puts the box: centred on `at` when given, else one tile on from the clip's box. */
function target(clip: Clip, at: Tile | null): Tile {
  if (at) return { x: at.x - Math.floor((clip.box.w - 1) / 2), y: at.y - Math.floor((clip.box.h - 1) / 2) };
  return { x: clip.box.x + 1, y: clip.box.y + 1 };
}

export function pasteClip(doc: LayoutDoc, clip: Clip, at: Tile | null = null): Pasted {
  const to = target(clip, at);
  const dx = Math.max(to.x, 0) - clip.box.x;
  const dy = Math.max(to.y, 0) - clip.box.y;
  const ids = newPieceIds(doc, clip.pieces.length);
  const shifted = clip.pieces.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }));
  const copies = shifted.map((p, i) => ({ ...p, id: ids[i]! }));
  return { doc: addPieces(doc, copies), ids, next: { pieces: shifted, box: { ...clip.box, x: clip.box.x + dx, y: clip.box.y + dy } } };
}
