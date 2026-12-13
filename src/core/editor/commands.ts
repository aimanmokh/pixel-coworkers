import { editCommand, type Command } from '../layout-doc/history';
import type { DocId, LayoutDoc, PieceDoc, Rotation, Tile } from '../layout-doc/types';
import { PIECES } from '../pieces';
import { pasteClip, type Clip, type Pasted } from './clipboard';
import { duplicateOffset } from './duplicate-spot';
import { addPiece, deletePieces, duplicatePieces, movePieces, rotatePieces, setPieceProps, setRoomFloor, type PieceProps } from './ops';

/**
 * The document operations as undoable commands (docs/EDITOR.md, "Commands and undo"). All are
 * `editCommand`s, so their inverse restores the prior document exactly. Commands that create
 * pieces are built against the current document so the caller learns the new ids up front.
 */

export type DocCommand = Command<LayoutDoc>;

/** "Move desk" for one piece, "Move 3 pieces" for several. */
export function piecesLabel(doc: LayoutDoc, ids: readonly DocId[], verb: string): string {
  if (ids.length !== 1) return `${verb} ${ids.length} pieces`;
  const p = doc.furniture.find((q) => q.id === ids[0]);
  return `${verb} ${p ? PIECES[p.kind].label.toLowerCase() : 'piece'}`;
}

/** The merge key of a drag of these pieces: one undo step until `seal()`. */
export const dragKey = (ids: readonly DocId[]): string => `drag:${[...ids].sort().join(',')}`;

export function moveCommand(doc: LayoutDoc, ids: readonly DocId[], dx: number, dy: number, mergeKey?: string): DocCommand {
  return editCommand(piecesLabel(doc, ids, 'Move'), (d) => movePieces(d, ids, dx, dy), mergeKey);
}

export function rotateCommand(doc: LayoutDoc, ids: readonly DocId[], by: Rotation): DocCommand {
  return editCommand(piecesLabel(doc, ids, 'Rotate'), (d) => rotatePieces(d, ids, by));
}

export function deleteCommand(doc: LayoutDoc, ids: readonly DocId[]): DocCommand {
  return editCommand(piecesLabel(doc, ids, 'Delete'), (d) => deletePieces(d, ids));
}

export function addCommand(piece: PieceDoc): DocCommand {
  return editCommand(`Add ${PIECES[piece.kind].label.toLowerCase()}`, (d) => addPiece(d, piece));
}

export function propsCommand(doc: LayoutDoc, id: DocId, props: PieceProps): DocCommand {
  return editCommand(piecesLabel(doc, [id], 'Change'), (d) => setPieceProps(d, id, props));
}

export function floorCommand(roomId: DocId, floor: string): DocCommand {
  return editCommand('Paint floor', (d) => setRoomFloor(d, roomId, floor));
}

/** Replace the whole draft (import, new from template): one undo step back to what was there. */
export function loadCommand(next: LayoutDoc, label = 'Load layout'): DocCommand {
  return editCommand(label, () => next);
}

/** A command that always yields `result` when run on `doc` (and recomputes on anything else). */
function fixed(label: string, doc: LayoutDoc, result: LayoutDoc, redo: (d: LayoutDoc) => LayoutDoc): DocCommand {
  return editCommand(label, (d) => (d === doc ? result : redo(d)));
}

/** Copies of pieces with fresh ids, by default beside the originals where they fit (duplicateOffset). */
export function duplicateCommand(doc: LayoutDoc, ids: readonly DocId[], [dx, dy] = duplicateOffset(doc, ids)): { cmd: DocCommand; ids: readonly DocId[] } {
  const made = duplicatePieces(doc, ids, dx, dy);
  const label = piecesLabel(doc, ids, 'Duplicate');
  return { cmd: fixed(label, doc, made.doc, (d) => duplicatePieces(d, ids, dx, dy).doc), ids: made.ids };
}

export function pasteCommand(doc: LayoutDoc, clip: Clip, at: Tile | null = null): Pasted & { cmd: DocCommand } {
  const made = pasteClip(doc, clip, at);
  const label = clip.pieces.length === 1 ? `Paste ${PIECES[clip.pieces[0]!.kind].label.toLowerCase()}` : `Paste ${clip.pieces.length} pieces`;
  return { ...made, cmd: fixed(label, doc, made.doc, (d) => pasteClip(d, clip, at).doc) };
}
