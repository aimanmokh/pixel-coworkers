import { CATALOG_CATEGORIES, catalogEntry, searchCatalog, type CatalogCategory, type CatalogEntry as CoreEntry } from '../../core/catalog';
import { PIECES, type PieceKind } from '../../core/pieces';
import type { Catalog, CatalogEntry } from './host';

/**
 * The catalog panel's view of builder 3's furniture catalog (src/core/catalog.ts): its categories
 * with tab labels, its search, and each entry with its thumbnail sprite, sizes, whether it turns,
 * and a one-line hint of what it is for (stations name what the agents use them for).
 */

const CATEGORY_LABELS: Readonly<Record<CatalogCategory, string>> = {
  work: 'Work', meeting: 'Meeting', kitchen: 'Kitchen', lounge: 'Lounge',
  storage: 'Storage', decor: 'Decor', outdoor: 'Outdoor', tech: 'Tech',
};

const STATION_HINT: Readonly<Record<string, string>> = {
  boss: 'Where the boss sits; agents report here.', board: 'The planning wall: tasks and the build light.',
  cabinet: 'Agents read files here.', shelf: 'Agents look things up here.', terminal: 'Agents run commands here.',
  studio: 'Agents draw and design here.', archive: 'Agents dig through history here.', coffee: 'Breaks start here.',
  kiosk: 'Visitors check in here.', mail: 'Agents send and fetch messages here.', print: 'Agents print reports here.',
  coatrack: 'Coats on the way in and out.', snack: 'Hired agents eat here.', terrace: 'Seats in the open air.',
  pingpong: 'A break game for two.', arcade: 'A break game.',
};

function hintOf(kind: PieceKind): string {
  const spec = PIECES[kind];
  if (spec.station) return STATION_HINT[spec.station] ?? 'A station agents use.';
  return spec.group === 'work' ? 'One agent works here.' : 'Decoration and comfort.';
}

function uiEntry(e: CoreEntry): CatalogEntry {
  return { kind: e.kind, label: e.label, category: e.category, sprite: e.thumbnail, tags: e.keywords, hint: hintOf(e.kind), sizes: e.sizes, rotates: e.rotates };
}

const isCategory = (id: string | null): id is CatalogCategory => id !== null && (CATALOG_CATEGORIES as readonly string[]).includes(id);

export const FURNITURE_CATALOG: Catalog = {
  categories: CATALOG_CATEGORIES.map((id) => ({ id, label: CATEGORY_LABELS[id] })),
  search: (query, category) => searchCatalog(query, isCategory(category) ? category : undefined).map(uiEntry),
  entry: (kind) => uiEntry(catalogEntry(kind)),
};
