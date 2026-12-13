import { boundsOf, frameFor } from './layout-doc/orient';
import { BREAK_SPOTS, ENCLOSURES, WALL_ROWS, wallSegments, type BreakSpot, type Rect, type SlotStation } from './office';
import type { Tile } from './path';
import { expandPiece, pieceRect, PIECES, type ExpandedPiece, type PlacedPiece } from './pieces';
import { planFromPieces, rectTiles, type FloorShell } from './plan-derive';
import { planGrid, reachableFrom } from './plan-grid';
import { clearanceIssues } from './clearance';
import { planningStretch, planningWall, spanTiles, type PlanningWall } from './planning-wall';

/**
 * Does a layout keep the office usable? Furniture must sit inside the building, off walls and
 * doorways and off each other; and everyone must still be able to work: enough desks, every
 * station the agents walk to, and every desk seat, chair and station slot reachable on foot from
 * the plan's entrance (a street door or a lift landing, wherever the plan puts it). Each problem names the piece and the tiles, so the editor can point at it.
 */

export interface LayoutIssue {
  readonly message: string;
  readonly tiles: readonly Tile[];
  /** Index of the piece at fault in the layout's furniture list. */
  readonly piece?: number;
  /** Only how it looks (a front hidden from the camera), not whether the office works: the editor lists it as a warning. */
  readonly warning?: boolean;
}

/**
 * At least four desks. Each main Claude Code session needs its own desk (extra sessions wait
 * outside); four covers the usual one to four sessions side by side, and keeps the
 * engineering room recognisable as an office rather than a lounge.
 */
export const MIN_DESKS = 4;

/** Stations the director sends agents to for their tools; break spots are optional. */
export const REQUIRED_STATIONS: readonly SlotStation[] = ['cabinet', 'terminal', 'shelf', 'board', 'boss', 'mail', 'archive', 'kiosk', 'print', 'studio', 'coffee', 'coatrack'];

const STATION_PIECE: Readonly<Record<string, string>> = Object.fromEntries(
  Object.values(PIECES).flatMap((spec) => (spec.station ? [[spec.station, spec.label]] : [])),
);

interface Layoutish {
  readonly furniture: readonly PlacedPiece[];
}

/** "an easel", "a coat rack": the article English wants before a lower-case noun. */
export function withArticle(noun: string): string {
  return `${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun}`;
}

const key = (t: Tile): string => `${t.x},${t.y}`;
const tile = (t: Tile): Tile => ({ x: t.x, y: t.y });
const where = (p: PlacedPiece): string => `${PIECES[p.kind].label} at ${p.x},${p.y}`;
const piecesTiles = (part: ExpandedPiece): Tile[] => part.furniture.flatMap((f) => rectTiles(f.rect));

function placementIssue(shell: FloorShell, p: PlacedPiece, part: ExpandedPiece, i: number): LayoutIssue | null {
  const { inside, walls } = shellChecks(shell);
  const tiles = piecesTiles(part);
  const { cols: COLS, rows: ROWS } = frameFor(boundsOf(shell.outline));
  const fail = (why: string, bad: readonly Tile[]): LayoutIssue => ({ message: `${where(p)} ${why}`, tiles: bad, piece: i });
  const outside = tiles.filter((t) => t.x < 1 || t.x > COLS - 2 || t.y < WALL_ROWS || t.y > ROWS - 2 || !inside(t.x, t.y));
  if (outside.length > 0) return fail('is outside the building.', outside);
  const onWall = tiles.filter((t) => walls.solid.has(key(t)));
  if (onWall.length > 0) return fail('stands on a wall.', onWall);
  const inDoor = tiles.filter((t) => walls.doors.has(key(t)));
  if (inDoor.length > 0) return fail('blocks a doorway.', inDoor);
  const door = shell.entrance;
  if (door && tiles.some((t) => t.x === door.x && t.y === door.y)) return fail('blocks the entrance.', [door]);
  return p.kind === 'whiteboard' ? whiteboardIssue(shell, p, fail) : null;
}

/** One piece's own placement problem (inside, off walls, doorways and the entrance, the board's wall), or null: cheap, no office checks. */
export function placementIssueOf(shell: FloorShell, p: PlacedPiece): LayoutIssue | null {
  return placementIssue(shell, p, expandPiece(p), 0);
}

/**
 * The board hangs on a tall wall over its spot (see planning-wall), with the build light and file
 * wall beside it: a row of spot tiles under the back wall (the frame's rows 0-1, see FloorPlan),
 * clear of its windows, or a column against the left wall, clear of the walls that meet it.
 */
function whiteboardIssue(shell: FloorShell, p: PlacedPiece, fail: (why: string, bad: readonly Tile[]) => LayoutIssue): LayoutIssue | null {
  const r = pieceRect(p);
  const wall = planningWall(r)!;
  return wall.side === 'left' ? leftBoardIssue(shell, r, wall, fail) : backBoardIssue(shell, r, wall, fail);
}

function backBoardIssue(shell: FloorShell, r: Rect, wall: PlanningWall, fail: (why: string, bad: readonly Tile[]) => LayoutIssue): LayoutIssue | null {
  if (r.y !== WALL_ROWS) return fail('must stand against the back wall.', rectTiles(r));
  const xs = spanTiles(planningStretch(wall));
  const overWindow = xs.filter((x) => shell.windows.some((w) => x >= w.x && x < w.x + w.w));
  if (overWindow.length > 0) return fail('would hang the board over a window.', overWindow.map((x) => ({ x, y: WALL_ROWS })));
  const { cols: COLS } = frameFor(boundsOf(shell.outline));
  if (xs[0]! < 1 || xs.at(-1)! > COLS - 2) return fail('leaves no room on the wall for the build light and file wall.', rectTiles(r));
  return null;
}

function leftBoardIssue(shell: FloorShell, r: Rect, wall: PlanningWall, fail: (why: string, bad: readonly Tile[]) => LayoutIssue): LayoutIssue | null {
  if (r.x !== 1) return fail('must stand against the left wall.', rectTiles(r));
  const { inside, walls } = shellChecks(shell);
  const ys = spanTiles(planningStretch(wall));
  if (ys.some((y) => y < WALL_ROWS || !inside(1, y))) return fail('leaves no room on the wall for the build light and file wall.', rectTiles(r));
  const across = ys.filter((y) => walls.solid.has(`1,${y}`) || walls.doors.has(`1,${y}`));
  if (across.length > 0) return fail('would hang the planning wall across a wall that meets it.', across.map((y) => ({ x: 1, y })));
  return null;
}

interface ShellChecks {
  inside(x: number, y: number): boolean;
  readonly walls: { readonly solid: Set<string>; readonly doors: Set<string> };
}
const shellCache = new WeakMap<FloorShell, ShellChecks>();

function shellChecks(shell: FloorShell): ShellChecks {
  const hit = shellCache.get(shell);
  if (hit) return hit;
  const empty = planGrid({ ...shell, furniture: [], slots: {}, desks: [], seats: [] });
  const segs = wallSegments(shell.wallRuns, shell.doorways);
  const walls = { solid: new Set(segs.filter((w) => !w.door).map(key)), doors: new Set(segs.filter((w) => w.door).map(key)) };
  const made = { inside: empty.inside, walls };
  shellCache.set(shell, made);
  return made;
}

function overlapIssues(pieces: readonly PlacedPiece[], parts: readonly ExpandedPiece[]): LayoutIssue[] {
  const owner = new Map<string, number>();
  const issues = new Map<number, LayoutIssue>();
  parts.forEach((part, i) => {
    const mine = pieces[i]!;
    for (const t of piecesTiles(part)) {
      const other = owner.get(key(t));
      if (other === i) continue;
      if (other === undefined || ENCLOSURES.has(pieces[other]!.kind) !== ENCLOSURES.has(mine.kind)) {
        if (!ENCLOSURES.has(mine.kind)) owner.set(key(t), i);
        else if (other === undefined) owner.set(key(t), i);
        continue;
      }
      const prev = issues.get(i);
      issues.set(i, { message: `${where(mine)} overlaps ${where(pieces[other]!)}.`, tiles: [...(prev?.tiles ?? []), t], piece: i });
    }
  });
  return [...issues.values()];
}

/** Desk seats, chairs and station slots that are blocked or cut off from the entrance. */
function reachIssues(shell: FloorShell, pieces: readonly PlacedPiece[], parts: readonly ExpandedPiece[]): LayoutIssue[] {
  const { grid } = planGrid(planFromPieces(shell, pieces));
  const reachable = shell.entrance ? reachableFrom(grid, shell.entrance) : new Set<string>();
  return parts.flatMap((part, i) => {
    const spots = [...(part.desk ? [part.desk.seat] : []), ...part.seats, ...Object.values(part.slots).flat()];
    const bad = spots.filter((s) => !reachable.has(key(s)));
    if (bad.length === 0) return [];
    const what = part.desk ? 'its seat is' : part.seats.length > 0 ? 'some of its chairs are' : 'the spot where people use it is';
    return [{ message: `${where(pieces[i]!)}: ${what} blocked or can't be reached from the entrance.`, tiles: bad.map(tile), piece: i }];
  });
}

/** Two pieces' chairs on one tile, or a work station's slot on someone's chair. */
function seatIssues(pieces: readonly PlacedPiece[], parts: readonly ExpandedPiece[]): LayoutIssue[] {
  const seatOwner = new Map<string, number>();
  const issues: LayoutIssue[] = [];
  parts.forEach((part, i) => {
    for (const s of [...(part.desk ? [part.desk.seat] : []), ...part.seats]) {
      const other = seatOwner.get(key(s));
      if (other !== undefined && other !== i) issues.push({ message: `${where(pieces[i]!)} shares a chair with ${where(pieces[other]!)}.`, tiles: [tile(s)], piece: i });
      else seatOwner.set(key(s), i);
    }
  });
  parts.forEach((part, i) => {
    const work = Object.entries(part.slots).filter(([station]) => !BREAK_SPOTS.includes(station as BreakSpot));
    const onSeat = work.flatMap(([, slots]) => slots).filter((s) => seatOwner.has(key(s)) && seatOwner.get(key(s)) !== i);
    if (onSeat.length > 0) issues.push({ message: `${where(pieces[i]!)}: people would stand on someone's chair to use it.`, tiles: onSeat.map(tile), piece: i });
  });
  return issues;
}

function officeIssues(shell: FloorShell, pieces: readonly PlacedPiece[]): LayoutIssue[] {
  const plan = planFromPieces(shell, pieces);
  const issues: LayoutIssue[] = [];
  if (plan.desks.length < MIN_DESKS) issues.push({ message: `The office needs at least ${MIN_DESKS} desks (it has ${plan.desks.length}).`, tiles: [] });
  for (const station of REQUIRED_STATIONS) {
    if ((plan.slots[station]?.length ?? 0) === 0) issues.push({ message: `The office needs ${withArticle((STATION_PIECE[station] ?? station).toLowerCase())}.`, tiles: [] });
  }
  return issues;
}

/** Every reason this layout would not work, or nothing. */
export function checkLayout(shell: FloorShell, layout: Layoutish): LayoutIssue[] {
  const pieces = layout.furniture;
  const parts = pieces.map(expandPiece);
  const placed = pieces.map((p, i) => placementIssue(shell, p, parts[i]!, i)).filter((x): x is LayoutIssue => x !== null);
  return [...placed, ...overlapIssues(pieces, parts), ...officeIssues(shell, pieces), ...reachIssues(shell, pieces, parts), ...seatIssues(pieces, parts), ...clearanceIssues(shell, pieces)];
}
