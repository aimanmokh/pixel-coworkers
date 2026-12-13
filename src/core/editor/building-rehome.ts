import { planTransform, rotatedSize, type PlanTransform } from '../layout-doc/orient';
import type { LayoutDoc, PieceDoc } from '../layout-doc/types';
import { docIssues, type DocIssue } from '../layout-doc/validate';
import { worldOf, worldPiece } from '../layout-doc/world';
import { placementIssueOf } from '../layout-check';
import { WALL_ROWS, type Rect } from '../office';
import { expandPiece, PIECES, pieceRect, type PieceKind } from '../pieces';
import { rectTileList, tileKey, tilesOf } from './polygon';

/**
 * After the building turns, the tall walls (world back and left) are different plan walls, so a
 * piece that must hang on one (the planning wall) may be left on a wall the camera looks through.
 * This moves each such piece to the nearest tall-wall spot that passes validation, or says why not.
 */

/** Kinds that only work against a tall wall (layout-check's whiteboard rule). */
export const WALL_HUNG: ReadonlySet<PieceKind> = new Set<PieceKind>(['whiteboard']);

/** How many candidate spots that pass the cheap spot check are fully validated per piece (each a full office check). */
const MAX_TRIES = 40;

const errorsOf = (issues: readonly DocIssue[]): DocIssue[] => issues.filter((i) => i.severity === 'error');

/** World rects along the back wall (rows) and the left wall (columns) a `len`-long piece could take. */
function tallWallSpots(t: PlanTransform, len: number): Rect[] {
  const spots: Rect[] = [];
  for (let x = 1; x + len - 1 <= t.frame.cols - 2; x++) spots.push({ x, y: WALL_ROWS, w: len, h: 1 });
  for (let y = WALL_ROWS; y + len - 1 <= t.frame.rows - 2; y++) spots.push({ x: 1, y, w: 1, h: len });
  return spots;
}

/** The plan piece that lands on world rect `spot`, keeping its turn; null when no size fits. */
function pieceOn(p: PieceDoc, spot: Rect, t: PlanTransform): PieceDoc | null {
  const tiles = rectTileList(spot).map(t.toPlan);
  const x = Math.min(...tiles.map((q) => q.x));
  const y = Math.min(...tiles.map((q) => q.y));
  const w = Math.max(...tiles.map((q) => q.x)) - x + 1;
  const h = Math.max(...tiles.map((q) => q.y)) - y + 1;
  const size = PIECES[p.kind].sizes.find(([a, b]) => {
    const [tw, th] = rotatedSize(a, b, p.rot ?? 0);
    return tw === w && th === h;
  });
  return size ? { ...p, x, y, w: size[0], h: size[1] } : null;
}

function candidates(doc: LayoutDoc, p: PieceDoc): PieceDoc[] {
  const t = planTransform(doc.footprint, doc.orientation);
  const inside = tilesOf(doc.footprint);
  const taken = new Set(doc.furniture.filter((q) => q.id !== p.id).flatMap((q) => rectTileList(pieceRect(q))).map(tileKey));
  const len = Math.max(...PIECES[p.kind].sizes.flat());
  const fits = (q: PieceDoc): boolean => rectTileList(pieceRect(q)).every((tile) => inside.has(tileKey(tile)) && !taken.has(tileKey(tile)));
  const dist = (q: PieceDoc): number => Math.abs(q.x - p.x) + Math.abs(q.y - p.y);
  return tallWallSpots(t, len)
    .map((spot) => pieceOn(p, spot, t))
    .filter((q): q is PieceDoc => q !== null && fits(q))
    .sort((a, b) => dist(a) - dist(b));
}

/** The document with `q` in its place; standing room (overflow spots) under the piece or its own spots gives way to it. */
function withPiece(doc: LayoutDoc, q: PieceDoc): LayoutDoc {
  const furniture = doc.furniture.map((p) => (p.id === q.id ? q : p));
  if (!doc.standing) return { ...doc, furniture };
  const t = planTransform(doc.footprint, doc.orientation);
  const part = expandPiece(worldPiece(t, q));
  const used = [...Object.values(part.slots).flat(), ...part.furniture.flatMap((f) => rectTileList(f.rect))];
  const taken = new Set(used.map((s) => tileKey(t.toPlan(s))));
  return { ...doc, furniture, standing: doc.standing.filter((s) => !taken.has(tileKey(s))) };
}

/**
 * Does the piece pass its own placement checks on this spot (the board's wall, walls, doorways, the
 * entrance)? Cheap, so every tall-wall spot gets it before any full office check.
 */
function spotCheck(doc: LayoutDoc): (q: PieceDoc) => boolean {
  const { shell, transform } = worldOf({ ...doc, furniture: [] });
  return (q) => placementIssueOf(shell, worldPiece(transform, q)) === null;
}

function rehomeOne(doc: LayoutDoc, p: PieceDoc, before: number): LayoutDoc | null {
  for (const q of candidates(doc, p).filter(spotCheck(doc)).slice(0, MAX_TRIES)) {
    const next = withPiece(doc, q);
    const errors = errorsOf(docIssues(next));
    if (!errors.some((i) => i.piece === p.id) && errors.length < before) return next;
  }
  return null;
}

export function rehomeWallHung(doc: LayoutDoc): { doc: LayoutDoc; notes: string[] } {
  const hung = doc.furniture.filter((p) => WALL_HUNG.has(p.kind));
  if (hung.length === 0) return { doc, notes: [] };
  let current = doc;
  const notes: string[] = [];
  for (const p of hung) {
    const errors = errorsOf(docIssues(current));
    if (!errors.some((i) => i.piece === p.id)) continue;
    const moved = rehomeOne(current, p, errors.length);
    if (moved) {
      current = moved;
      notes.push(`${PIECES[p.kind].label} moved onto a tall wall.`);
    } else notes.push(`${PIECES[p.kind].label} has no free tall wall to hang on: clear a stretch of the back or left wall for it, or turn the building back.`);
  }
  return { doc: current, notes };
}
