import { checkLayout } from '../layout-check';
import type { Rect } from '../office';
import type { Tile } from '../path';
import { rectTiles } from '../plan-derive';
import { boundsOf, type PlanTransform } from './orient';
import { docChars, parseDoc } from './parse';
import { DOC_LIMITS, type DocId, type LayoutDoc, type Side } from './types';
import { worldOf } from './world';

/**
 * Live validation (docs/EDITOR.md, "Validation API"): every reason a document would not make a
 * working office, each with the plan-frame tiles to point at and the piece or room at fault.
 * Structural checks (the building itself) run first; when they pass, the office checks of
 * layout-check (placement, overlaps, clearances, reachability, required stations) run on the
 * document turned into the world frame, and their tiles come back in the plan frame.
 */

export type IssueSeverity = 'error' | 'warning';
export type IssueCode =
  | 'footprint-span' | 'footprint-split' | 'footprint-hole'
  | 'room-outside' | 'room-duplicate' | 'wall-outside' | 'doorway-off-wall'
  | 'window-not-outer' | 'window-hidden' | 'entrance-not-street' | 'id-duplicate' | 'room-sealed'
  | 'office';

export interface DocIssue {
  readonly code: IssueCode;
  readonly severity: IssueSeverity;
  readonly message: string;
  /** Tiles to highlight, in the document's plan frame. */
  readonly tiles: readonly Tile[];
  readonly piece?: DocId;
  readonly room?: DocId;
}

const key = (t: Tile): string => `${t.x},${t.y}`;
const STEPS: Readonly<Record<Side, Tile>> = { north: { x: 0, y: -1 }, east: { x: 1, y: 0 }, south: { x: 0, y: 1 }, west: { x: -1, y: 0 } };
const err = (code: IssueCode, message: string, tiles: readonly Tile[] = [], more: Partial<DocIssue> = {}): DocIssue => ({ code, severity: 'error', message, tiles, ...more });

/** Tiles of a set reachable from its first one (4-connected). */
function flood(start: Tile, open: (t: Tile) => boolean): Set<string> {
  const seen = new Set([key(start)]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    for (const d of Object.values(STEPS)) {
      const n = { x: queue[i]!.x + d.x, y: queue[i]!.y + d.y };
      if (!seen.has(key(n)) && open(n)) {
        seen.add(key(n));
        queue.push(n);
      }
    }
  }
  return seen;
}

function footprintIssues(doc: LayoutDoc, inside: ReadonlySet<string>): DocIssue[] {
  const b = boundsOf(doc.footprint);
  if (b.x1 - b.x0 + 1 > DOC_LIMITS.span || b.y1 - b.y0 + 1 > DOC_LIMITS.span) return [err('footprint-span', `The building can be at most ${DOC_LIMITS.span} tiles on a side.`)];
  const tiles = doc.footprint.flatMap(rectTiles);
  const joined = flood(tiles[0]!, (t) => inside.has(key(t)));
  if (joined.size !== inside.size) return [err('footprint-split', 'The building must be one piece: every part has to touch another along a side.', tiles.filter((t) => !joined.has(key(t))))];
  const box = (t: Tile): boolean => t.x >= b.x0 - 1 && t.x <= b.x1 + 1 && t.y >= b.y0 - 1 && t.y <= b.y1 + 1;
  const outside = flood({ x: b.x0 - 1, y: b.y0 - 1 }, (t) => box(t) && !inside.has(key(t)));
  const holes: Tile[] = [];
  for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) if (!inside.has(`${x},${y}`) && !outside.has(`${x},${y}`)) holes.push({ x, y });
  return holes.length > 0 ? [err('footprint-hole', 'The building cannot have a courtyard (a hole in its footprint) yet.', holes)] : [];
}

const outsideOf = (rects: readonly Rect[], inside: ReadonlySet<string>): Tile[] => rects.flatMap(rectTiles).filter((t) => !inside.has(key(t)));

function roomIssues(doc: LayoutDoc, inside: ReadonlySet<string>): DocIssue[] {
  const names = new Set<string>();
  return doc.rooms.flatMap((r) => {
    const out: DocIssue[] = [];
    const bad = outsideOf(r.rects, inside);
    if (bad.length > 0) out.push(err('room-outside', `${r.name} reaches outside the building.`, bad, { room: r.id }));
    if (names.has(r.name.toLowerCase())) out.push(err('room-duplicate', `Two rooms are called ${r.name}.`, [], { room: r.id }));
    names.add(r.name.toLowerCase());
    return out;
  });
}

function wallIssues(doc: LayoutDoc, inside: ReadonlySet<string>): DocIssue[] {
  const wallTiles = new Set<string>();
  const out: DocIssue[] = [];
  for (const w of doc.walls) {
    const r = w.axis === 'x' ? { x: w.x, y: w.y, w: w.len, h: 1 } : { x: w.x, y: w.y, w: 1, h: w.len };
    const bad = outsideOf([r], inside);
    if (bad.length > 0) out.push(err('wall-outside', 'A wall runs outside the building.', bad));
    for (const t of rectTiles(r)) wallTiles.add(key(t));
  }
  const loose = doc.doorways.filter((d) => !wallTiles.has(key(d)));
  if (loose.length > 0) out.push(err('doorway-off-wall', 'A doorway is not in a wall.', loose));
  return out;
}

function windowIssues(doc: LayoutDoc, inside: ReadonlySet<string>, worldSides: readonly Side[]): DocIssue[] {
  return doc.windows.flatMap((w, i) => {
    const step = STEPS[w.side];
    const tiles = Array.from({ length: w.len }, (_, j) => (w.side === 'north' || w.side === 'south' ? { x: w.x + j, y: w.y } : { x: w.x, y: w.y + j }));
    const bad = tiles.filter((t) => !inside.has(key(t)) || inside.has(key({ x: t.x + step.x, y: t.y + step.y })));
    if (bad.length > 0) return [err('window-not-outer', `The window at x ${w.x}, y ${w.y} is not on an outside wall.`, bad)];
    // Only the tall back (north) and left (west) walls are drawn; front walls are cut away to see in
    const side = worldSides[i]!;
    return side === 'north' || side === 'west' ? [] : [{ code: 'window-hidden' as const, severity: 'warning' as const, message: `The window at x ${w.x}, y ${w.y} is on the ${side === 'east' ? 'right' : 'front'} wall, which the camera looks through, so it will not show.`, tiles }];
  });
}

/** Rooms nobody can walk into from the entrance: walls all round and no doorway (a warning: an empty store room still works). */
function sealedRoomIssues(doc: LayoutDoc, inside: ReadonlySet<string>): DocIssue[] {
  const doors = new Set(doc.doorways.map(key));
  const solid = new Set(doc.walls.flatMap((w) => rectTiles(w.axis === 'x' ? { x: w.x, y: w.y, w: w.len, h: 1 } : { x: w.x, y: w.y, w: 1, h: w.len })).map(key).filter((k) => !doors.has(k)));
  const open = (t: Tile): boolean => inside.has(key(t)) && !solid.has(key(t));
  if (!open(doc.entrance)) return [];
  const reached = flood(doc.entrance, open);
  return doc.rooms.flatMap((r) => {
    const floor = r.rects.flatMap(rectTiles).filter(open);
    if (floor.length === 0 || floor.some((t) => reached.has(key(t)))) return [];
    const message = `Nobody can walk into ${r.name}: walls close it in. Cut a doorway with the Door tool (D).`;
    return [{ code: 'room-sealed' as const, severity: 'warning' as const, message, tiles: floor, room: r.id }];
  });
}

function idIssues(doc: LayoutDoc): DocIssue[] {
  const seen = new Set<string>();
  const dupes = [...doc.furniture.map((p) => p.id), ...doc.rooms.map((r) => r.id)].filter((id) => (seen.has(id) ? true : (seen.add(id), false)));
  return dupes.length > 0 ? [err('id-duplicate', `Duplicate ids: ${[...new Set(dupes)].join(', ')}.`)] : [];
}

/** Every structural and office issue of a (well-formed) document. */
export function docIssues(doc: LayoutDoc): DocIssue[] {
  const inside = new Set(doc.footprint.flatMap(rectTiles).map(key));
  const shape = footprintIssues(doc, inside);
  if (shape.length > 0) return shape;
  const world = worldOf(doc);
  const structural = [
    ...idIssues(doc), ...roomIssues(doc, inside), ...wallIssues(doc, inside),
    ...windowIssues(doc, inside, world.windows.map((w) => w.side)), ...entranceIssues(doc, inside, world.transform),
    ...sealedRoomIssues(doc, inside),
  ];
  if (structural.some((i) => i.severity === 'error')) return structural;
  const office = checkLayout(world.shell, { furniture: world.pieces }).map((i): DocIssue => ({
    code: 'office',
    severity: i.warning ? 'warning' : 'error',
    message: i.message,
    tiles: i.tiles.map(world.transform.toPlan),
    ...(i.piece !== undefined ? { piece: doc.furniture[i.piece]!.id } : {}),
  }));
  return [...structural, ...office];
}

/** The entrance must be on the street-facing edge: in the world frame, the tile in front of it is outside. */
function entranceIssues(doc: LayoutDoc, inside: ReadonlySet<string>, transform: PlanTransform): DocIssue[] {
  const t = transform.tile(doc.entrance);
  const front = transform.toPlan({ x: t.x, y: t.y + 1 });
  if (inside.has(key(doc.entrance)) && !inside.has(key(front))) return [];
  return [err('entrance-not-street', 'The entrance must be on the wall that faces the street.', [doc.entrance])];
}

export interface DocCheck {
  /** The parsed document (null when it is not a version 3 document at all). */
  readonly doc: LayoutDoc | null;
  readonly issues: readonly DocIssue[];
  /** Well formed and no errors (warnings are fine): what the server accepts. */
  readonly ok: boolean;
}

export function checkDoc(raw: unknown): DocCheck {
  const doc = docChars(raw) > DOC_LIMITS.chars ? null : parseDoc(raw);
  if (!doc) return { doc: null, issues: [], ok: false };
  const issues = docIssues(doc);
  return { doc, issues, ok: !issues.some((i) => i.severity === 'error') };
}

/** A document that is well formed and makes a working office, or null (the server's validator). */
export function validateDoc(raw: unknown): LayoutDoc | null {
  const c = checkDoc(raw);
  return c.ok ? c.doc : null;
}
