import type { FloorPlan } from './floorplan';
import { DEFAULT_PIECES, MAIN_SHELL } from './floors/main';
import { checkLayout } from './layout-check';
import { isPieceKind, PIECES, type PlacedPiece } from './pieces';
import { FLOOR_FINISHES, planFromPieces, type FloorShell, type RoomFloors } from './plan-derive';

export { checkLayout, MIN_DESKS, REQUIRED_STATIONS, type LayoutIssue } from './layout-check';

/**
 * The office layout document (~/.bullpen/layout.json), version 2: the building it was made for,
 * the furniture and each room's floor. The building itself (outline, walls, doorways, windows,
 * street) is fixed and not in it. `validateLayout` is strict: unknown keys, kinds, sizes or rooms,
 * another building, or an office that would not work (see layout-check), and the whole document
 * is refused.
 *
 * Version 1 documents were made for the building before it was turned to face the street with its
 * short side: their coordinates mean nothing on today's grid. `readLayout` (used when a saved file
 * is loaded) turns one, or any layout made for another building, into an `OutdatedLayout` marker,
 * so the page shows the office as shipped and says why instead of placing furniture at random.
 */

export const LAYOUT_VERSION = 2;

export interface LayoutFile {
  readonly version: typeof LAYOUT_VERSION;
  /** The building the layout was made for (`buildingOf(shell)`). */
  readonly building: string;
  readonly furniture: readonly PlacedPiece[];
  readonly floors: RoomFloors;
}

/** A saved layout that belongs to another (older) building: shown as the default office, with a notice. */
export interface OutdatedLayout {
  readonly outdated: true;
  /** What it was made for: the old grid's documents carry no name. */
  readonly building: string;
}

/** The name a layout document uses for a building shell. */
export function buildingOf(shell: FloorShell): string {
  return shell.building ?? shell.name;
}

export const MAX_PIECES = 300;
/** Well under the server's 256 KB body cap; the default office is about 5 KB. */
export const MAX_DOC_CHARS = 64 * 1024;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const onlyKeys = (o: Record<string, unknown>, allowed: readonly string[]): boolean => Object.keys(o).every((k) => allowed.includes(k));
const isTile = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 100;

function parsePiece(v: unknown): PlacedPiece | null {
  if (!isObject(v) || !onlyKeys(v, ['kind', 'x', 'y', 'w', 'h', 'chairs', 'rot'])) return null;
  const { kind, x, y, w, h, chairs, rot } = v;
  if (rot !== undefined && rot !== 90 && rot !== 180 && rot !== 270) return null;
  if (!isPieceKind(kind) || !isTile(x) || !isTile(y)) return null;
  const spec = PIECES[kind];
  if ((w === undefined) !== (h === undefined)) return null;
  if (w !== undefined && !spec.sizes.some(([sw, sh]) => sw === w && sh === h)) return null;
  if (chairs !== undefined && (typeof chairs !== 'boolean' || spec.seats !== 'optional')) return null;
  return { kind, x, y, ...(w !== undefined ? { w: w as number, h: h as number } : {}), ...(chairs ? { chairs } : {}), ...(rot !== undefined ? { rot } : {}) };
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
  if (!isObject(doc) || !onlyKeys(doc, ['version', 'building', 'furniture', 'floors']) || doc.version !== LAYOUT_VERSION) return null;
  if (doc.building !== buildingOf(shell)) return null;
  if (!Array.isArray(doc.furniture) || doc.furniture.length > MAX_PIECES) return null;
  const furniture = doc.furniture.map(parsePiece);
  const floors = parseFloors(doc.floors, shell);
  if (furniture.some((p) => p === null) || floors === null) return null;
  return { version: LAYOUT_VERSION, building: buildingOf(shell), furniture: furniture as PlacedPiece[], floors };
}

/** Old building label for version 1 documents (made before the building had a name in the file). */
const FIRST_BUILDING = 'main-40x27';

/** A layout document made for another building: version 1, or version 2 naming another building. */
function outdatedOf(doc: unknown, shell: FloorShell): OutdatedLayout | null {
  if (!isObject(doc) || !Array.isArray(doc.furniture)) return null;
  if (doc.version === 1) return { outdated: true, building: FIRST_BUILDING };
  const other = doc.version === LAYOUT_VERSION && typeof doc.building === 'string' && doc.building !== buildingOf(shell);
  return other ? { outdated: true, building: (doc.building as string).slice(0, 64) } : null;
}

export function isOutdatedLayout(doc: unknown): doc is OutdatedLayout {
  return isObject(doc) && doc.outdated === true && typeof doc.building === 'string' && onlyKeys(doc, ['outdated', 'building']);
}

/** A saved layout as loaded: usable, made for another building (outdated), or nothing worth reading. */
export function readLayout(doc: unknown, shell: FloorShell = MAIN_SHELL): LayoutFile | OutdatedLayout | null {
  return outdatedOf(doc, shell) ?? validateLayout(doc, shell);
}

/** What the page tells the user when a saved layout could not be used, or null. */
export function layoutNotice(doc: unknown): string | null {
  if (!isOutdatedLayout(doc)) return null;
  return 'Your saved office layout was made for an older building, so the new office is shown as shipped. Open Edit office to arrange it again.';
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
  return { version: LAYOUT_VERSION, building: buildingOf(MAIN_SHELL), furniture: DEFAULT_PIECES, floors: {} };
}

/** The floor plan a layout describes. */
export function layoutPlan(layout: LayoutFile, shell: FloorShell = MAIN_SHELL): FloorPlan {
  return planFromPieces(shell, layout.furniture, layout.floors);
}
