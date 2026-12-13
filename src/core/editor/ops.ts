import { addRotation, rotatedSize, rotateRectIn } from '../layout-doc/orient';
import { DOC_LIMITS, type DocId, type LayoutDoc, type PieceDoc, type Rect, type Rotation, type Tile } from '../layout-doc/types';
import { catalogEntry } from '../catalog';
import { ENCLOSURES } from '../office';
import { pieceRect } from '../pieces';

/**
 * Document operations for the editor (docs/EDITOR.md, "Commands and undo"): pure functions from a
 * document to the next one, all in the PLAN frame and all by piece id. Nothing is mutated; an
 * operation that changes nothing returns the very same document, so history records no step.
 * commands.ts wraps these as undoable commands.
 */

export type PieceProps = Partial<Pick<PieceDoc, 'kind' | 'w' | 'h' | 'rot' | 'chairs'>>;

const withFurniture = (doc: LayoutDoc, furniture: readonly PieceDoc[]): LayoutDoc => ({ ...doc, furniture });
const inRect = (t: Tile, r: Rect): boolean => t.x >= r.x && t.x < r.x + r.w && t.y >= r.y && t.y < r.y + r.h;
const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** A fresh `p<n>` id: one past the highest in use. */
export function newPieceId(doc: LayoutDoc, taken: ReadonlySet<DocId> = new Set()): DocId {
  const ids = [...doc.furniture.map((p) => p.id), ...doc.rooms.map((r) => r.id), ...taken];
  const top = Math.max(0, ...ids.map((id) => /^p(\d+)$/.exec(id)).map((m) => (m ? Number(m[1]) : 0)));
  return `p${top + 1}`;
}

/** Several fresh ids at once. */
export function newPieceIds(doc: LayoutDoc, n: number): DocId[] {
  return Array.from({ length: n }).reduce<DocId[]>((ids) => [...ids, newPieceId(doc, new Set(ids))], []);
}

export function addPiece(doc: LayoutDoc, piece: PieceDoc): LayoutDoc {
  return withFurniture(doc, [...doc.furniture, piece]);
}

export function addPieces(doc: LayoutDoc, pieces: readonly PieceDoc[]): LayoutDoc {
  return pieces.length === 0 ? doc : withFurniture(doc, [...doc.furniture, ...pieces]);
}

export function deletePieces(doc: LayoutDoc, ids: readonly DocId[]): LayoutDoc {
  const gone = new Set(ids);
  const kept = doc.furniture.filter((p) => !gone.has(p.id));
  return kept.length === doc.furniture.length ? doc : withFurniture(doc, kept);
}

/** Pieces standing wholly inside a moving glass pod (or rug, or pergola): they move with it. */
export function ridersOf(doc: LayoutDoc, ids: readonly DocId[]): DocId[] {
  const moving = new Set(ids);
  const shells = doc.furniture.filter((p) => moving.has(p.id) && ENCLOSURES.has(p.kind)).map(pieceRect);
  const within = (r: Rect, o: Rect): boolean => r.x >= o.x && r.y >= o.y && r.x + r.w <= o.x + o.w && r.y + r.h <= o.y + o.h;
  return doc.furniture
    .filter((p) => !moving.has(p.id) && !ENCLOSURES.has(p.kind) && shells.some((o) => within(pieceRect(p), o)))
    .map((p) => p.id);
}

/** Clamp a shift so every moving piece stays inside the plan frame's coordinates. */
function clampShift(pieces: readonly PieceDoc[], dx: number, dy: number): [number, number] {
  const rects = pieces.map(pieceRect);
  const lo = (v: (r: Rect) => number): number => Math.min(...rects.map(v));
  const hi = (v: (r: Rect) => number): number => Math.max(...rects.map(v));
  const cx = Math.max(-lo((r) => r.x), Math.min(dx, DOC_LIMITS.coord - hi((r) => r.x + r.w - 1)));
  const cy = Math.max(-lo((r) => r.y), Math.min(dy, DOC_LIMITS.coord - hi((r) => r.y + r.h - 1)));
  return [cx, cy];
}

/** Shift pieces (and whatever stands in a moving pod) by whole tiles. */
export function movePieces(doc: LayoutDoc, ids: readonly DocId[], dx: number, dy: number): LayoutDoc {
  const moving = new Set([...ids, ...ridersOf(doc, ids)]);
  const pieces = doc.furniture.filter((p) => moving.has(p.id));
  if (pieces.length === 0) return doc;
  const [sx, sy] = clampShift(pieces, dx, dy);
  if (sx === 0 && sy === 0) return doc;
  return withFurniture(doc, doc.furniture.map((p) => (moving.has(p.id) ? { ...p, x: p.x + sx, y: p.y + sy } : p)));
}

/** Bounding box of some rects. */
export function boxOf(rects: readonly Rect[]): Rect {
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  return { x, y, w: Math.max(...rects.map((r) => r.x + r.w)) - x, h: Math.max(...rects.map((r) => r.y + r.h)) - y };
}

const withRot = (p: PieceDoc, rot: Rotation): PieceDoc => {
  const { rot: _, ...rest } = p;
  return rot === 0 ? rest : { ...rest, rot };
};

const turns = (p: PieceDoc): boolean => catalogEntry(p.kind).rotates;

/**
 * Turn pieces (and their pod riders) clockwise by `by` about the group's box, which keeps its
 * centre: a lone piece turns in place, and turning four times (or there and back) is a no-op.
 * Pieces that do not turn (round, square-symmetric, wall-bound) keep their footprint and turn;
 * in a group they only move with it, and on their own nothing changes.
 */
export function rotatePieces(doc: LayoutDoc, ids: readonly DocId[], by: Rotation): LayoutDoc {
  const moving = new Set([...ids, ...ridersOf(doc, ids)]);
  const pieces = doc.furniture.filter((p) => moving.has(p.id));
  if (by === 0 || !pieces.some((p) => ids.includes(p.id) && turns(p))) return doc;
  const box = boxOf(pieces.map(pieceRect));
  const [tw, th] = rotatedSize(box.w, box.h, by);
  const ox = box.x + Math.trunc((box.w - tw) / 2);
  const oy = box.y + Math.trunc((box.h - th) / 2);
  const turn = (p: PieceDoc): PieceDoc => {
    const r = pieceRect(p);
    const q = rotateRectIn({ ...r, x: r.x - box.x, y: r.y - box.y }, box.w, box.h, by);
    if (!turns(p)) return { ...p, x: q.x + ox + Math.trunc((q.w - r.w) / 2), y: q.y + oy + Math.trunc((q.h - r.h) / 2) };
    return withRot({ ...p, x: q.x + ox, y: q.y + oy }, addRotation(p.rot ?? 0, by));
  };
  const turned = doc.furniture.map((p) => (moving.has(p.id) ? turn(p) : p));
  const [sx, sy] = clampShift(turned.filter((p) => moving.has(p.id)), 0, 0);
  return withFurniture(doc, turned.map((p) => (moving.has(p.id) ? { ...p, x: p.x + sx, y: p.y + sy } : p)));
}

/** Copies of pieces, shifted, with fresh ids (returned in the same order). */
export function duplicatePieces(doc: LayoutDoc, ids: readonly DocId[], dx: number, dy: number): { doc: LayoutDoc; ids: DocId[] } {
  const wanted = new Set(ids);
  const source = doc.furniture.filter((p) => wanted.has(p.id));
  const fresh = newPieceIds(doc, source.length);
  const copies = source.map((p, i) => ({ ...p, id: fresh[i]!, x: p.x + dx, y: p.y + dy }));
  const [sx, sy] = copies.length > 0 ? clampShift(copies, 0, 0) : [0, 0];
  return { doc: addPieces(doc, copies.map((p) => ({ ...p, x: p.x + sx, y: p.y + sy }))), ids: fresh };
}

/** Change a piece's kind, size, turn or chairs; defaults (rot 0, no chairs) are left out. */
export function setPieceProps(doc: LayoutDoc, id: DocId, props: PieceProps): LayoutDoc {
  const at = doc.furniture.findIndex((p) => p.id === id);
  if (at < 0) return doc;
  const merged: PieceDoc = { ...doc.furniture[at]!, ...props };
  const { chairs, rot, ...rest } = merged;
  const next: PieceDoc = { ...rest, ...(chairs ? { chairs: true } : {}), ...(rot ? { rot } : {}) };
  return withFurniture(doc, doc.furniture.map((p, i) => (i === at ? next : p)));
}

/** Repaint a room's floor; its colour follows the finish. */
export function setRoomFloor(doc: LayoutDoc, roomId: DocId, floor: string): LayoutDoc {
  const room = doc.rooms.find((r) => r.id === roomId);
  if (!room || (room.floor === floor && room.colour === undefined)) return doc;
  const { colour: _, ...rest } = room;
  return { ...doc, rooms: doc.rooms.map((r) => (r === room ? { ...rest, floor } : r)) };
}

/** The piece covering a plan tile; something standing in a pod wins over the pod. Last drawn wins. */
export function pieceAt(doc: LayoutDoc, t: Tile): DocId | null {
  const hits = doc.furniture.filter((p) => inRect(t, pieceRect(p)));
  const solid = hits.filter((p) => !ENCLOSURES.has(p.kind));
  return (solid.at(-1) ?? hits.at(-1))?.id ?? null;
}

/** Pieces whose footprint touches a plan-frame box, in document order. */
export function piecesIn(doc: LayoutDoc, box: Rect): DocId[] {
  return doc.furniture.filter((p) => overlaps(pieceRect(p), box)).map((p) => p.id);
}

/** The room a plan tile is in (first match wins, as for the office), or null. */
export function roomAt(doc: LayoutDoc, t: Tile): DocId | null {
  return doc.rooms.find((r) => r.rects.some((q) => inRect(t, q)))?.id ?? null;
}
