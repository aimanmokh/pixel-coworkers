import type { FloorPlan } from './floorplan';
import { DEFAULT_PIECES, MAIN_SHELL } from './floors/main';
import { checkLayout } from './layout-check';
import { isPieceKind, PIECES, type PlacedPiece } from './pieces';
import { FLOOR_FINISHES, planFromPieces, type FloorShell, type RoomFloors } from './plan-derive';

export { checkLayout, MIN_DESKS, REQUIRED_STATIONS, type LayoutIssue } from './layout-check';

/**
 * The office layout document (~/.bullpen/layout.json), version 1: the furniture and each room's
 * floor. The building itself (outline, walls, doorways, windows, street) is fixed and not in it.
 * `validateLayout` is strict: unknown keys, kinds, sizes or rooms, or an office that would not
 * work (see layout-check), and the whole document is refused.
 */

export interface LayoutFile {
  readonly version: 1;
  readonly furniture: readonly PlacedPiece[];
  readonly floors: RoomFloors;
}

export const MAX_PIECES = 300;
/** Well under the server's 256 KB body cap; the default office is about 5 KB. */
export const MAX_DOC_CHARS = 64 * 1024;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const onlyKeys = (o: Record<string, unknown>, allowed: readonly string[]): boolean => Object.keys(o).every((k) => allowed.includes(k));
const isTile = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 100;

function parsePiece(v: unknown): PlacedPiece | null {
  if (!isObject(v) || !onlyKeys(v, ['kind', 'x', 'y', 'w', 'h', 'chairs'])) return null;
  const { kind, x, y, w, h, chairs } = v;
  if (!isPieceKind(kind) || !isTile(x) || !isTile(y)) return null;
  const spec = PIECES[kind];
  if ((w === undefined) !== (h === undefined)) return null;
  if (w !== undefined && !spec.sizes.some(([sw, sh]) => sw === w && sh === h)) return null;
  if (chairs !== undefined && (typeof chairs !== 'boolean' || spec.seats !== 'optional')) return null;
  return { kind, x, y, ...(w !== undefined ? { w: w as number, h: h as number } : {}), ...(chairs ? { chairs } : {}) };
}

/** Only indoor rooms of the shell, only known floor finishes. */
function parseFloors(v: unknown, shell: FloorShell): RoomFloors | null {
  if (v === undefined) return {};
  if (!isObject(v)) return null;
  const indoor = new Set(shell.rooms.filter((r) => !r.outdoor).map((r) => r.name));
  const out: Record<string, string> = {};
  for (const [room, floor] of Object.entries(v)) {
    if (!indoor.has(room) || typeof floor !== 'string' || !Object.hasOwn(FLOOR_FINISHES, floor)) return null;
    out[room] = floor;
  }
  return out;
}

/** The document's shape only (no usability checks), against a building shell (the shipped one by default). */
export function parseLayout(doc: unknown, shell: FloorShell = MAIN_SHELL): LayoutFile | null {
  if (!isObject(doc) || !onlyKeys(doc, ['version', 'furniture', 'floors']) || doc.version !== 1) return null;
  if (!Array.isArray(doc.furniture) || doc.furniture.length > MAX_PIECES) return null;
  const furniture = doc.furniture.map(parsePiece);
  const floors = parseFloors(doc.floors, shell);
  if (furniture.some((p) => p === null) || floors === null) return null;
  return { version: 1, furniture: furniture as PlacedPiece[], floors };
}

/** A layout document that is well formed and keeps the office usable, or null. */
export function validateLayout(doc: unknown, shell: FloorShell = MAIN_SHELL): LayoutFile | null {
  let size: number;
  try {
    size = JSON.stringify(doc)?.length ?? 0;
  } catch {
    return null;
  }
  if (size > MAX_DOC_CHARS) return null;
  const layout = parseLayout(doc, shell);
  return layout && checkLayout(shell, layout).length === 0 ? layout : null;
}

/** The office as shipped (the furniture of floors/main.ts), as a layout document. */
export function defaultLayout(): LayoutFile {
  return { version: 1, furniture: DEFAULT_PIECES, floors: {} };
}

/** The floor plan a layout describes. */
export function layoutPlan(layout: LayoutFile, shell: FloorShell = MAIN_SHELL): FloorPlan {
  return planFromPieces(shell, layout.furniture, layout.floors);
}
