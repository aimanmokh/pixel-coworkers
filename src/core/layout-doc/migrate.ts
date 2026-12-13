import { MAIN_SHELL } from '../floors/main';
import { readLayout, type LayoutFile, type OutdatedLayout } from '../layout-file';
import type { Rect, Room } from '../office';
import { rectTiles, type FloorShell } from '../plan-derive';
import { boundsOf } from './orient';
import { DOC_VERSION, type LayoutDoc, type PieceDoc, type RoomDoc, type RoomType, type WindowDoc } from './types';

/**
 * Version 2 documents (furniture and room floors for the one fixed building) to version 3 (the
 * whole building). The shell comes from the code (MAIN_SHELL), the furniture and floors from the
 * file; the plan frame is the world frame of today's office and the orientation 0, so the migrated
 * office is the same office, tile for tile (test/layout-doc-migrate.test.ts).
 */

/** Today's room names to room types; anything else is 'other' (or 'terrace' when open-air). */
const TYPE_BY_NAME: Readonly<Record<string, RoomType>> = {
  Terrace: 'terrace', 'Server room': 'server', Archive: 'archive', Boss: 'boss', Library: 'library',
  Engineering: 'work', Corridor: 'corridor', Canteen: 'canteen', Studio: 'studio', Boardroom: 'meeting',
  'Mail & print': 'mail', Lobby: 'lobby', 'Game lounge': 'lounge',
};

export function roomTypeOf(room: Pick<Room, 'name' | 'outdoor'>): RoomType {
  return TYPE_BY_NAME[room.name] ?? (room.outdoor ? 'terrace' : 'other');
}

/** A short id from a name: lower case, dashes, unique among `taken`. */
export function idFrom(name: string, taken: ReadonlySet<string>): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20) || 'room';
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

function roomsOf(shell: FloorShell, floors: Readonly<Record<string, string>>): RoomDoc[] {
  const taken = new Set<string>();
  return shell.rooms.map((r) => {
    const id = idFrom(r.name, taken);
    taken.add(id);
    const repainted = Object.hasOwn(floors, r.name);
    return {
      id,
      name: r.name,
      type: roomTypeOf(r),
      rects: [r.rect, ...(r.more ?? [])],
      ...(r.outdoor ? { outdoor: true } : {}),
      floor: repainted ? floors[r.name]! : r.floor,
      ...(repainted ? {} : { colour: r.colour }),
    };
  });
}

/** A back-wall window (an x span on rows 0-1) as the north edge of the footprint's top tile in each column. */
function windowsOf(shell: FloorShell): WindowDoc[] {
  const tiles = shell.outline.flatMap(rectTiles);
  const top = (x: number): number => Math.min(...tiles.filter((t) => t.x === x).map((t) => t.y));
  return shell.windows.map((w: Rect) => ({ x: w.x, y: top(w.x), len: w.w, side: 'north' }));
}

function entranceOf(shell: FloorShell): { x: number; y: number } {
  if (shell.entrance) return { ...shell.entrance };
  const b = boundsOf(shell.outline);
  return { x: Math.floor((b.x0 + b.x1) / 2), y: b.y1 };
}

/** A version 2 layout as a version 3 document, for the shell it was made for (the shipped one by default). */
export function migrateV2(layout: LayoutFile, shell: FloorShell = MAIN_SHELL): LayoutDoc {
  const furniture: PieceDoc[] = layout.furniture.map((p, i) => ({ id: `p${i + 1}`, ...p }));
  return {
    version: DOC_VERSION,
    name: shell.name,
    orientation: 0,
    footprint: shell.outline.map((r) => ({ ...r })),
    rooms: roomsOf(shell, layout.floors),
    walls: shell.wallRuns.map((w) => ({ x: w.x, y: w.y, len: w.len, axis: w.axis, kind: w.kind })),
    doorways: shell.doorways.map((d) => ({ x: d.x, y: d.y })),
    windows: windowsOf(shell),
    entrance: entranceOf(shell),
    ...(shell.gates ? { gates: shell.gates.map((g) => ({ ...g })) } : {}),
    standing: shell.standing.map((s) => ({ ...s })),
    ...(shell.walkways ? { walkways: shell.walkways.map((r) => ({ ...r })) } : {}),
    furniture,
  };
}

/**
 * A saved version 2 document (the old ~/.bullpen/layout.json) as version 3: migrated when it is a
 * usable layout for the shipped building, the OutdatedLayout marker when it was made for another
 * building (the page then shows the default office and says why), null when it is not a layout.
 */
export function migrateSavedV2(doc: unknown): LayoutDoc | OutdatedLayout | null {
  const read = readLayout(doc);
  if (read === null) return null;
  return 'outdated' in read ? read : migrateV2(read);
}
