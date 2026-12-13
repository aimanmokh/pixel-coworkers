import { catalogEntry } from '../catalog';
import { addRotation, rotatedSize } from '../layout-doc/orient';
import type { LayoutDoc, PieceDoc, Rotation } from '../layout-doc/types';
import { PIECES, type PieceKind } from '../pieces';
import { addCommand, type DocCommand } from './commands';
import { addedErrors, pieceName, quickIssues } from './live-check';
import { addPiece, newPieceId } from './ops';
import { centredOrigin } from './snap';

/**
 * Placing furniture (docs/EDITOR.md, builder 3), all pure: the piece armed from the catalog with
 * its size and turn, the ghost it makes under the pointer (plan frame), whether that ghost fits,
 * and the command that places it. The furniture tool (src/web/editor/tools/furniture.ts) drives it.
 */

export interface Placement {
  readonly kind: PieceKind;
  /** Index into the kind's sizes (PIECES[kind].sizes, unturned). */
  readonly size: number;
  /** Plan-frame turn, as PieceDoc.rot. */
  readonly rot: Rotation;
}

export interface Verdict {
  readonly ok: boolean;
  /** Why it does not fit, in plain language; null when it does. */
  readonly message: string | null;
}

export function armPlacement(kind: PieceKind): Placement {
  return { kind, size: 0, rot: 0 };
}

/** Turn the armed piece by a quarter turn (90 clockwise, 270 anticlockwise); kinds that do not rotate stay put. */
export function turnPlacement(p: Placement, by: Rotation): Placement {
  return catalogEntry(p.kind).rotates ? { ...p, rot: addRotation(p.rot, by) } : p;
}

/** Choose one of the kind's sizes; the index wraps round both ways. */
export function withSize(p: Placement, size: number): Placement {
  const n = PIECES[p.kind].sizes.length;
  return { ...p, size: ((size % n) + n) % n };
}

/** The armed piece's unturned size. */
export function sizeOf(p: Placement): readonly [number, number] {
  return PIECES[p.kind].sizes[p.size] ?? PIECES[p.kind].sizes[0]!;
}

/** The piece that would be placed with its turned footprint centred on `at` (a fractional plan position). */
export function ghostPiece(doc: LayoutDoc, p: Placement, at: readonly [number, number]): PieceDoc {
  const [w, h] = sizeOf(p);
  const [dx, dy] = PIECES[p.kind].sizes[0]!;
  const [tw, th] = rotatedSize(w, h, p.rot);
  const o = centredOrigin(at, tw, th);
  return {
    id: newPieceId(doc),
    kind: p.kind,
    x: o.x,
    y: o.y,
    ...(w !== dx || h !== dy ? { w, h } : {}),
    ...(p.rot !== 0 ? { rot: p.rot } : {}),
    ...(PIECES[p.kind].seats === 'optional' ? { chairs: true } : {}),
  };
}

/**
 * Does the ghost fit where it is? First the cheap footprint check (inside, off walls and doorways,
 * not on another piece), then the full one: placing it must add no error, to itself (its chairs,
 * its use spot, walkways) or to its neighbours. Run once per tile, turn and size, not per pixel.
 */
export function ghostVerdict(doc: LayoutDoc, ghost: PieceDoc): Verdict {
  const after = addPiece(doc, ghost);
  const quick = quickIssues(after, [ghost.id]);
  const issues = quick.length > 0 ? quick : addedErrors(doc, after, ghost.id);
  return issues.length === 0 ? { ok: true, message: null } : { ok: false, message: ghostNamed(after, ghost, issues[0]!.message) };
}

/** The ghost is not placed yet, so it is "the new plant", not "Plant 3 in Engineering" (QA-42). */
function ghostNamed(after: LayoutDoc, ghost: PieceDoc, message: string): string {
  const name = pieceName(after, ghost.id);
  const called = `the new ${PIECES[ghost.kind].label.toLowerCase()}`;
  const named = message.split(name).join(called);
  return named.startsWith(called) ? `T${named.slice(1)}` : named;
}

/** Place the ghost: one undo step. */
export function placeCommand(ghost: PieceDoc): DocCommand {
  return addCommand(ghost);
}
