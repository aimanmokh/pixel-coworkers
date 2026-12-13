import { docIssues, type DocIssue } from '../layout-doc/validate';
import type { DocId, LayoutDoc, Tile } from '../layout-doc/types';
import { worldOf } from '../layout-doc/world';
import { ENCLOSURES } from '../office';
import { expandPiece, pieceRect, PIECES } from '../pieces';
import { rectTiles } from '../plan-derive';
import { roomAt } from './ops';
import { blockedTiles } from './snap';

/**
 * Live validation for the editor (docs/EDITOR.md, "Validation API"). Issues come from `docIssues`
 * with their messages rewritten in plain language: pieces are named ("Desk 3 in Engineering")
 * instead of placed by world coordinates ("Desk at 25,26"), which mean nothing once the building
 * turns. While a drag is under way only the dragged pieces' placement is checked, so it stays
 * smooth; the full check runs debounced after the last edit (LiveCheck).
 */

const key = (t: Tile): string => `${t.x},${t.y}`;

/** "Desk (facing the camera)" number 2 is "Desk 2 (facing the camera)". */
const numbered = (label: string, n: number): string => label.replace(/^([^(]*?)( \(.*)?$/, (_, noun: string, rest = '') => `${noun} ${n}${rest}`);

/** Every piece's display name: its label, a number when there are several of the kind, and its room. */
export function pieceNames(doc: LayoutDoc): ReadonlyMap<DocId, string> {
  const counts = new Map<string, number>();
  for (const p of doc.furniture) counts.set(p.kind, (counts.get(p.kind) ?? 0) + 1);
  const seen = new Map<string, number>();
  const rooms = new Map(doc.rooms.map((r) => [r.id, r.name]));
  return new Map(doc.furniture.map((p) => {
    const n = (seen.get(p.kind) ?? 0) + 1;
    seen.set(p.kind, n);
    const r = pieceRect(p);
    const room = roomAt(doc, { x: r.x + Math.floor((r.w - 1) / 2), y: r.y + Math.floor((r.h - 1) / 2) });
    const label = counts.get(p.kind)! > 1 ? numbered(PIECES[p.kind].label, n) : PIECES[p.kind].label;
    return [p.id, room ? `${label} in ${rooms.get(room)}` : label];
  }));
}

export function pieceName(doc: LayoutDoc, id: DocId): string {
  return pieceNames(doc).get(id) ?? 'A piece that is gone';
}

/** Rewrite "Desk at 25,26" (world coordinates) as the piece's name, and drop other coordinates. */
export function plainMessages(doc: LayoutDoc, issues: readonly DocIssue[]): DocIssue[] {
  if (issues.length === 0) return [];
  const names = pieceNames(doc);
  const world = worldOf(doc).pieces;
  const whereOf = new Map<DocId, string>();
  const byWhere = new Map<string, string>();
  doc.furniture.forEach((p, i) => {
    const w = world[i]!;
    const where = `${PIECES[w.kind].label} at ${w.x},${w.y}`;
    whereOf.set(p.id, where);
    if (!byWhere.has(where)) byWhere.set(where, names.get(p.id)!);
  });
  const wheres = [...byWhere.keys()].sort((a, b) => b.length - a.length);
  const rewrite = (i: DocIssue): string => {
    // An office message starts with its own piece: name it first (two pieces can share a spot)
    const own = i.piece !== undefined ? whereOf.get(i.piece) : undefined;
    const head = own && i.message.startsWith(own) ? `${names.get(i.piece!)}${i.message.slice(own.length)}` : i.message;
    const named = wheres.reduce((s, w) => (s.includes(w) ? s.split(w).join(byWhere.get(w)!) : s), head);
    return named.replace(/ at \d+,\d+/g, '');
  };
  return issues.map((i) => (i.code === 'office' ? { ...i, message: rewrite(i) } : i));
}

/** The full check, in plain language. A document the checks cannot read is one issue, not a crash. */
export function liveIssues(doc: LayoutDoc): DocIssue[] {
  try {
    return plainMessages(doc, docIssues(doc));
  } catch {
    return [{ code: 'office', severity: 'error', message: 'This layout could not be checked. Undo the last change.', tiles: [] }];
  }
}

const checked = new WeakMap<LayoutDoc, readonly DocIssue[]>();

/** The full check's errors, as docIssues words them; remembered per document (they are immutable). */
function rawErrors(doc: LayoutDoc): readonly DocIssue[] {
  const known = checked.get(doc);
  if (known) return known;
  let errors: readonly DocIssue[];
  try {
    errors = docIssues(doc).filter((i) => i.severity === 'error');
  } catch {
    errors = [{ code: 'office', severity: 'error', message: 'This layout could not be checked.', tiles: [] }];
  }
  checked.set(doc, errors);
  return errors;
}

const issueKey = (i: DocIssue): string => `${i.code}|${i.piece ?? ''}|${i.message}`;

/**
 * The errors `after` has that `before` did not (each counted once per time it occurs), in plain
 * language, `first`'s own errors leading: what one edit, such as placing a piece, would break.
 * Whole-office errors that name no piece and no tile ("needs at least 4 desks (it has 1)") are
 * left out: their wording follows a count, and placing a piece never makes them worse.
 */
export function addedErrors(before: LayoutDoc, after: LayoutDoc, first?: DocId): DocIssue[] {
  const left = new Map<string, number>();
  for (const i of rawErrors(before)) left.set(issueKey(i), (left.get(issueKey(i)) ?? 0) + 1);
  const added = rawErrors(after).filter((i) => i.piece !== undefined || i.tiles.length > 0).filter((i) => {
    const n = left.get(issueKey(i)) ?? 0;
    left.set(issueKey(i), n - 1);
    return n <= 0;
  });
  const own = added.filter((i) => first !== undefined && i.piece === first);
  return plainMessages(after, [...own, ...added.filter((i) => !own.includes(i))]);
}

const solidTiles = (doc: LayoutDoc, except: ReadonlySet<DocId>): Map<string, DocId> =>
  new Map(doc.furniture.filter((p) => !except.has(p.id) && !ENCLOSURES.has(p.kind)).flatMap((p) => rectTiles(pieceRect(p)).map((t) => [key(t), p.id] as const)));

/**
 * The cheap check for a drag: do these pieces fit where they are (inside, off walls, doorways and
 * the entrance, not on another piece)? Plan frame, no derivation: safe on every pointer move.
 */
export function quickIssues(doc: LayoutDoc, ids: readonly DocId[]): DocIssue[] {
  const moving = new Set(ids);
  const blocked = blockedTiles(doc);
  const doors = new Set([...doc.doorways, doc.entrance].map(key));
  const others = solidTiles(doc, moving);
  const names = pieceNames(doc);
  return doc.furniture.filter((p) => moving.has(p.id)).flatMap((p): DocIssue[] => {
    const tiles = expandPiece(p).furniture.flatMap((f) => rectTiles(f.rect));
    const fail = (why: string, bad: Tile[]): DocIssue[] => [{ code: 'office', severity: 'error', message: `${names.get(p.id)} ${why}`, tiles: bad, piece: p.id }];
    const off = tiles.filter(blocked);
    if (off.length > 0) return fail('is outside the building or on a wall.', off);
    const inDoor = tiles.filter((t) => doors.has(key(t)));
    if (inDoor.length > 0) return fail('blocks a doorway or the entrance.', inDoor);
    const hit = ENCLOSURES.has(p.kind) ? [] : tiles.filter((t) => others.has(key(t)));
    return hit.length > 0 ? fail(`overlaps ${names.get(others.get(key(hit[0]!))!)}.`, hit) : [];
  });
}

/** Issues by piece and by tile, for the overlay and the inspector. */
export interface IssueIndex {
  readonly byPiece: ReadonlyMap<DocId, readonly DocIssue[]>;
  readonly tiles: ReadonlySet<string>;
}

export function indexIssues(issues: readonly DocIssue[]): IssueIndex {
  const byPiece = new Map<DocId, DocIssue[]>();
  for (const i of issues) if (i.piece !== undefined) byPiece.set(i.piece, [...(byPiece.get(i.piece) ?? []), i]);
  return { byPiece, tiles: new Set(issues.flatMap((i) => i.tiles.map(key))) };
}

/** Errors block saving and test mode; warnings do not. */
export const hasErrors = (issues: readonly DocIssue[]): boolean => issues.some((i) => i.severity === 'error');

export interface Timers {
  set(fn: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

const BROWSER_TIMERS: Timers = { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) };
export const LIVE_DELAY_MS = 120;

/**
 * Debounced live validation: `schedule` after every command runs the full check LIVE_DELAY_MS
 * after the last one; `dragging` swaps in the quick check for the dragged pieces at once,
 * keeping the last full result for everything else.
 */
export class LiveCheck {
  private full: readonly DocIssue[] = [];
  private shown: readonly DocIssue[] = [];
  private pending: unknown = null;

  constructor(private readonly onChange: (issues: readonly DocIssue[]) => void, private readonly timers: Timers = BROWSER_TIMERS, private readonly delay = LIVE_DELAY_MS) {}

  issues(): readonly DocIssue[] {
    return this.shown;
  }

  /** Check now (opening the editor, loading a layout). */
  now(doc: LayoutDoc): void {
    this.cancel();
    this.full = liveIssues(doc);
    this.publish(this.full);
  }

  schedule(doc: LayoutDoc): void {
    this.cancel();
    this.pending = this.timers.set(() => {
      this.pending = null;
      this.now(doc);
    }, this.delay);
  }

  dragging(doc: LayoutDoc, ids: readonly DocId[]): void {
    const moving = new Set(ids);
    this.publish([...this.full.filter((i) => i.piece === undefined || !moving.has(i.piece)), ...quickIssues(doc, ids)]);
  }

  cancel(): void {
    if (this.pending !== null) this.timers.clear(this.pending);
    this.pending = null;
  }

  private publish(issues: readonly DocIssue[]): void {
    this.shown = issues;
    this.onChange(issues);
  }
}
