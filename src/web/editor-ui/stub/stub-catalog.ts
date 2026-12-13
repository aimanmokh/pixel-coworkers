import { PIECE_KINDS, PIECES, type PieceKind } from '../../../core/pieces';
import type { Catalog, CatalogEntry } from '../host';

/**
 * STUB (builder 4) for builder 3's catalog (src/core/catalog.ts): categories from the piece
 * groups, a station hint, and a word search over label, kind and group. Replaced at merge.
 */

const CATEGORIES = [
  { id: 'work', label: 'Desks' },
  { id: 'station', label: 'Stations' },
  { id: 'meeting', label: 'Meeting' },
  { id: 'break', label: 'Breaks' },
  { id: 'decor', label: 'Decor' },
] as const;

const STATION_HINT: Readonly<Record<string, string>> = {
  boss: 'Where the boss sits; agents report here.', board: 'The planning wall: tasks and the build light.',
  cabinet: 'Agents read files here.', shelf: 'Agents look things up here.', terminal: 'Agents run commands here.',
  studio: 'Agents draw and design here.', archive: 'Agents dig through history here.', coffee: 'Breaks start here.',
  kiosk: 'Visitors check in here.', mail: 'Agents send and fetch messages here.', print: 'Agents print reports here.',
  coatrack: 'Coats on the way in and out.', snack: 'Hired agents eat here.', terrace: 'Seats in the open air.',
  pingpong: 'A break game for two.', arcade: 'A break game.',
};

function entryOf(kind: PieceKind): CatalogEntry {
  const spec = PIECES[kind];
  const hint = spec.station ? (STATION_HINT[spec.station] ?? 'A station agents use.') : spec.group === 'work' ? 'One agent works here.' : 'Decoration and comfort.';
  return { kind, label: spec.label, category: spec.group, sprite: spec.sprite, tags: [kind.toLowerCase(), spec.group, ...(spec.station ? [spec.station] : [])], hint };
}

const ENTRIES = PIECE_KINDS.map(entryOf);

export const STUB_CATALOG: Catalog = {
  categories: CATEGORIES,
  search(query, category) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const hay = (e: CatalogEntry): string => `${e.label} ${e.tags.join(' ')}`.toLowerCase();
    return ENTRIES.filter((e) => (category === null || e.category === category) && words.every((w) => hay(e).includes(w)));
  },
  entry: (kind) => ENTRIES.find((e) => e.kind === kind)!,
};
