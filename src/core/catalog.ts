import { rotateDir } from './layout-doc/orient';
import type { Rotation } from './layout-doc/types';
import type { Dir } from './office';
import { baseFront } from './piece-front';
import { PIECE_KINDS, PIECES, pieceSize, type PieceKind, type PlacedPiece } from './pieces';
import { chooseLook, lookOf, type LookChoice } from './catalog-looks';

/**
 * The furniture catalog the editor's palette shows (docs/EDITOR.md, builder 3): every placeable kind
 * with its label, category, sizes, search keywords, thumbnail sprite and whether it turns, plus the
 * sprite choice for any turn (catalog-looks). The UI reads CATALOG / searchCatalog; the renderer
 * reads pieceLook.
 */

export type CatalogCategory = 'work' | 'meeting' | 'kitchen' | 'lounge' | 'storage' | 'decor' | 'outdoor' | 'tech';
export const CATALOG_CATEGORIES: readonly CatalogCategory[] = ['work', 'meeting', 'kitchen', 'lounge', 'storage', 'decor', 'outdoor', 'tech'];

export interface CatalogSize {
  /** Unturned footprint, as a PieceDoc's w/h. */
  readonly w: number;
  readonly h: number;
  readonly label: string;
}

export interface CatalogEntry {
  readonly kind: PieceKind;
  readonly label: string;
  readonly category: CatalogCategory;
  /** The default size first. */
  readonly sizes: readonly CatalogSize[];
  /** Lower-case words search matches besides the label. */
  readonly keywords: readonly string[];
  /** Sprite for the palette tile: the default size seen from the front. */
  readonly thumbnail: string;
  /** Whether R / Shift+R turn it (round, square-symmetric and wall-bound pieces do not). */
  readonly rotates: boolean;
  /** A kind kept for old layouts that another covers (deskBack = desk turned 180; mailDesk = the Mail desk station, drawn as the archive counter): not listed. */
  readonly hidden: boolean;
}

interface Meta {
  readonly category: CatalogCategory;
  readonly keywords: string;
  readonly rotates?: false;
  readonly hidden?: true;
}

const META: Readonly<Record<PieceKind, Meta>> = {
  desk: { category: 'work', keywords: 'workstation computer monitor seat chair agent' },
  deskBack: { category: 'work', keywords: 'workstation computer', hidden: true },
  bossDesk: { category: 'work', keywords: 'lead manager executive office chair' },
  whiteboard: { category: 'work', keywords: 'board planning status wall', rotates: false },
  studyDesk: { category: 'work', keywords: 'library reading lamp chair' },
  drawingDesk: { category: 'work', keywords: 'drafting studio design' },
  easel: { category: 'work', keywords: 'studio art canvas paint' },
  reception: { category: 'work', keywords: 'front desk lobby counter' },
  archive: { category: 'work', keywords: 'checkout library counter clerk' },
  mailDesk: { category: 'work', keywords: 'post service counter clerk', hidden: true },
  table: { category: 'meeting', keywords: 'meeting conference boardroom team chair' },
  roundTable: { category: 'meeting', keywords: 'kitchen round chair', rotates: false },
  huddleTable: { category: 'meeting', keywords: 'small round huddle chair', rotates: false },
  pod: { category: 'meeting', keywords: 'glass booth phone room', rotates: false },
  coffee: { category: 'kitchen', keywords: 'counter espresso machine kitchen bar' },
  fridge: { category: 'kitchen', keywords: 'refrigerator kitchen cold' },
  vending: { category: 'kitchen', keywords: 'snack machine food' },
  cooler: { category: 'kitchen', keywords: 'water drink', rotates: false },
  canteenTable: { category: 'kitchen', keywords: 'cafe canteen lunch dining chair' },
  sofa: { category: 'lounge', keywords: 'couch settee seat' },
  sofaBack: { category: 'lounge', keywords: 'couch', hidden: true },
  armchair: { category: 'lounge', keywords: 'chair seat lounge' },
  beanbag: { category: 'lounge', keywords: 'seat bag', rotates: false },
  lounger: { category: 'lounge', keywords: 'chaise recliner sun' },
  coffeeTable: { category: 'lounge', keywords: 'low table' },
  tvStand: { category: 'lounge', keywords: 'television screen display media' },
  pingpong: { category: 'lounge', keywords: 'table tennis game' },
  arcade: { category: 'lounge', keywords: 'game cabinet retro' },
  dogbed: { category: 'lounge', keywords: 'pet dog', rotates: false },
  shelf: { category: 'storage', keywords: 'bookshelf books library' },
  bookcase: { category: 'storage', keywords: 'books library shelf' },
  cabinet: { category: 'storage', keywords: 'file filing drawers' },
  lockers: { category: 'storage', keywords: 'locker parcel steel' },
  archiveRow: { category: 'storage', keywords: 'filing archive drawers' },
  credenza: { category: 'storage', keywords: 'sideboard cupboard' },
  materialShelf: { category: 'storage', keywords: 'studio samples fabric' },
  coatrack: { category: 'storage', keywords: 'coats hooks hanger', rotates: false },
  mail: { category: 'storage', keywords: 'post letters pigeonholes' },
  sortingCounter: { category: 'storage', keywords: 'mail post trays' },
  parcels: { category: 'storage', keywords: 'boxes packages', rotates: false },
  plant: { category: 'decor', keywords: 'pot green leaves', rotates: false },
  floorLamp: { category: 'decor', keywords: 'light lamp', rotates: false },
  rug: { category: 'decor', keywords: 'carpet mat floor', rotates: false },
  mat: { category: 'decor', keywords: 'door entrance', rotates: false },
  logoWall: { category: 'decor', keywords: 'feature wall brand lobby' },
  bookstack: { category: 'decor', keywords: 'books pile', rotates: false },
  bin: { category: 'decor', keywords: 'waste trash rubbish', rotates: false },
  recycleBins: { category: 'decor', keywords: 'recycling waste shred' },
  umbrellaStand: { category: 'decor', keywords: 'umbrella rain', rotates: false },
  pergola: { category: 'outdoor', keywords: 'roof terrace shade', rotates: false },
  bistroTable: { category: 'outdoor', keywords: 'terrace cafe round chair', rotates: false },
  terraceTable: { category: 'outdoor', keywords: 'parasol umbrella patio chair', rotates: false },
  planter: { category: 'outdoor', keywords: 'flowers pot', rotates: false },
  bench: { category: 'outdoor', keywords: 'seat park' },
  rack: { category: 'tech', keywords: 'server computer network' },
  terminal: { category: 'tech', keywords: 'console screen standing' },
  printer: { category: 'tech', keywords: 'print copier paper' },
  kiosk: { category: 'tech', keywords: 'check-in screen self service' },
  coolingCabinet: { category: 'tech', keywords: 'server cooling air' },
};

function entryOf(kind: PieceKind): CatalogEntry {
  const spec = PIECES[kind];
  const meta = META[kind];
  const sizes = spec.sizes.map(([w, h]) => ({ w, h, label: `${w} x ${h}` }));
  const [w, h] = spec.sizes[0]!;
  return {
    kind,
    label: spec.label,
    category: meta.category,
    sizes,
    keywords: meta.keywords.split(' '),
    thumbnail: chooseLook(lookOf(kind, w, h), lookDirOf(kind, w, h, 0)).sprite,
    rotates: meta.rotates ?? true,
    hidden: meta.hidden ?? false,
  };
}

/** Which way a piece's front faces after `rot`: its own front, or for pieces with none, its long side's +y / +x. */
function lookDirOf(kind: PieceKind, w: number, h: number, rot: Rotation): Dir {
  return rotateDir(baseFront(kind, w, h) ?? (h > w ? 'right' : 'down'), rot);
}

/** Every placeable kind, in PIECES order (desk first). */
export const CATALOG: readonly CatalogEntry[] = PIECE_KINDS.map(entryOf);

export function catalogEntry(kind: PieceKind): CatalogEntry {
  return CATALOG.find((e) => e.kind === kind)!;
}

const words = (text: string): string[] => text.toLowerCase().split(/[^a-z0-9-]+/).flatMap((w) => (w.includes('-') ? [w, ...w.split('-')] : [w])).filter(Boolean);

/** What an entry answers to: its label's words (hyphenated ones whole and split), kind, keywords and category. */
const hayOf = (e: CatalogEntry): string[] => [...words(e.label), e.kind.toLowerCase(), ...e.keywords, e.category];

/** A query word and its singular guesses: desks > desk, boxes > box, shelves > shelf. */
function stems(w: string): string[] {
  if (w.length < 4) return [w];
  const out = [w];
  if (w.endsWith('ves')) out.push(`${w.slice(0, -3)}f`);
  if (w.endsWith('es')) out.push(w.slice(0, -2));
  if (w.endsWith('s')) out.push(w.slice(0, -1));
  return out;
}

/** A word matches a hay word it starts, or (four letters or more) one it is inside: chair > armchair. */
const matches = (hay: readonly string[], w: string): boolean => stems(w).some((s) => hay.some((h) => h.startsWith(s) || (s.length >= 4 && h.includes(s))));

/** Listed entries matching every word of `query` (label, kind, keyword or category; plurals too), in one category or all. */
export function searchCatalog(query: string, category?: CatalogCategory): CatalogEntry[] {
  const asked = words(query);
  return CATALOG.filter((e) => !e.hidden && (!category || e.category === category)).filter((e) => {
    const hay = hayOf(e);
    return asked.every((w) => matches(hay, w));
  });
}

/** The sprite (and mirror) that draws a placed piece, from its kind, unturned size and rot in the world frame. */
export function pieceLook(p: PlacedPiece): LookChoice {
  const [w, h] = pieceSize(p);
  return chooseLook(lookOf(p.kind, w, h), lookDirOf(p.kind, w, h, p.rot ?? 0));
}

export interface WantedArt {
  readonly kind: PieceKind;
  readonly w: number;
  readonly h: number;
  readonly rot: Rotation;
  readonly standIn: string;
}

/** Every rotatable kind, size and turn still drawn by a stand-in: the art list for new facings. */
export function wantedArt(): WantedArt[] {
  return CATALOG.filter((e) => e.rotates).flatMap((e) =>
    e.sizes.flatMap(({ w, h }) =>
      ([0, 90, 180, 270] as const).flatMap((rot) => {
        const look = pieceLook({ kind: e.kind, x: 0, y: 0, w, h, rot });
        return look.fallback ? [{ kind: e.kind, w, h, rot, standIn: look.sprite }] : [];
      }),
    ),
  );
}
