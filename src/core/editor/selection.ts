import type { DocId, LayoutDoc } from '../layout-doc/types';

/**
 * What is selected: pieces and rooms by id (the same shape as EditorApi's Selection). Every
 * function returns a new selection, or the same one when nothing changes.
 */

export type SelectMode = 'replace' | 'add' | 'toggle' | 'remove';

export interface Selection {
  readonly pieces: ReadonlySet<DocId>;
  readonly rooms: ReadonlySet<DocId>;
}

export interface SelectIds {
  readonly pieces?: readonly DocId[];
  readonly rooms?: readonly DocId[];
}

export const EMPTY_SELECTION: Selection = { pieces: new Set(), rooms: new Set() };

function combine(current: ReadonlySet<DocId>, ids: readonly DocId[], mode: SelectMode): ReadonlySet<DocId> {
  if (mode === 'replace') return new Set(ids);
  if (mode === 'add') return new Set([...current, ...ids]);
  if (mode === 'remove') return new Set([...current].filter((id) => !ids.includes(id)));
  const flipped = new Set(current);
  for (const id of ids) {
    if (flipped.has(id)) flipped.delete(id);
    else flipped.add(id);
  }
  return flipped;
}

const sameSet = (a: ReadonlySet<DocId>, b: ReadonlySet<DocId>): boolean => a.size === b.size && [...a].every((id) => b.has(id));

/** Apply a selection gesture. `replace` replaces both kinds; the others touch only the kinds given. */
export function selectIds(sel: Selection, ids: SelectIds, mode: SelectMode): Selection {
  const pieces = mode === 'replace' || ids.pieces ? combine(sel.pieces, ids.pieces ?? [], mode) : sel.pieces;
  const rooms = mode === 'replace' || ids.rooms ? combine(sel.rooms, ids.rooms ?? [], mode) : sel.rooms;
  return sameSet(pieces, sel.pieces) && sameSet(rooms, sel.rooms) ? sel : { pieces, rooms };
}

/** Drop ids that are no longer in the document (after undo, delete, load). */
export function pruneSelection(sel: Selection, doc: LayoutDoc): Selection {
  const pieceIds = new Set(doc.furniture.map((p) => p.id));
  const roomIds = new Set(doc.rooms.map((r) => r.id));
  const pieces = new Set([...sel.pieces].filter((id) => pieceIds.has(id)));
  const rooms = new Set([...sel.rooms].filter((id) => roomIds.has(id)));
  return pieces.size === sel.pieces.size && rooms.size === sel.rooms.size ? sel : { pieces, rooms };
}

export function selectAllPieces(doc: LayoutDoc): Selection {
  return { pieces: new Set(doc.furniture.map((p) => p.id)), rooms: new Set() };
}

/** The selected piece ids in document order (stable for commands and labels). */
export function selectedPieces(sel: Selection, doc: LayoutDoc): DocId[] {
  return doc.furniture.filter((p) => sel.pieces.has(p.id)).map((p) => p.id);
}

export const isEmptySelection = (sel: Selection): boolean => sel.pieces.size === 0 && sel.rooms.size === 0;
