import { MAIN_SHELL } from './floors/main';
import type { LayoutFile } from './layout-file';
import { ENCLOSURES } from './office';
import { pieceRect, type PlacedPiece } from './pieces';
import type { FloorShell } from './plan-derive';

/**
 * The layout being edited: the current document and the ones before it, for undo. Every edit
 * returns a new draft; nothing is changed in place.
 */

export interface Draft {
  readonly layout: LayoutFile;
  readonly past: readonly LayoutFile[];
}

const MAX_UNDO = 100;

export function newDraft(layout: LayoutFile): Draft {
  return { layout, past: [] };
}

function edit(d: Draft, layout: LayoutFile): Draft {
  return { layout, past: [...d.past, d.layout].slice(-MAX_UNDO) };
}

export function canUndo(d: Draft): boolean {
  return d.past.length > 0;
}

export function undo(d: Draft): Draft {
  const prev = d.past.at(-1);
  return prev ? { layout: prev, past: d.past.slice(0, -1) } : d;
}

const withFurniture = (l: LayoutFile, furniture: readonly PlacedPiece[]): LayoutFile => ({ ...l, furniture });

function contains(outer: PlacedPiece, inner: PlacedPiece): boolean {
  const o = pieceRect(outer);
  const i = pieceRect(inner);
  return i.x >= o.x && i.y >= o.y && i.x + i.w <= o.x + o.w && i.y + i.h <= o.y + o.h;
}

/** Pieces that move with this one: whatever stands inside a glass pod. */
export function riders(layout: LayoutFile, index: number): number[] {
  const p = layout.furniture[index];
  if (!p || !ENCLOSURES.has(p.kind)) return [];
  return layout.furniture.flatMap((q, i) => (i !== index && !ENCLOSURES.has(q.kind) && contains(p, q) ? [i] : []));
}

/** The layout with piece `index` (and its riders) shifted so the piece's corner lands on x, y. */
export function moved(layout: LayoutFile, index: number, x: number, y: number): LayoutFile {
  const p = layout.furniture[index];
  if (!p) return layout;
  const dx = x - p.x;
  const dy = y - p.y;
  const moving = new Set([index, ...riders(layout, index)]);
  return withFurniture(layout, layout.furniture.map((q, i) => (moving.has(i) ? { ...q, x: q.x + dx, y: q.y + dy } : q)));
}

export function movePiece(d: Draft, index: number, x: number, y: number): Draft {
  return edit(d, moved(d.layout, index, x, y));
}

export function addPiece(d: Draft, piece: PlacedPiece): Draft {
  return edit(d, withFurniture(d.layout, [...d.layout.furniture, piece]));
}

export function removePiece(d: Draft, index: number): Draft {
  return edit(d, withFurniture(d.layout, d.layout.furniture.filter((_, i) => i !== index)));
}

/** Chairs round a table for hired agents, or none. */
export function setChairs(d: Draft, index: number, on: boolean): Draft {
  const p = d.layout.furniture[index];
  if (!p) return d;
  const { chairs: _, ...rest } = p;
  const next: PlacedPiece = on ? { ...rest, chairs: true } : rest;
  return edit(d, withFurniture(d.layout, d.layout.furniture.map((q, i) => (i === index ? next : q))));
}

/** Repaint a room; picking its shipped floor again drops the override. */
export function setFloor(d: Draft, room: string, floor: string, shell: FloorShell = MAIN_SHELL): Draft {
  const shipped = shell.rooms.find((r) => r.name === room)?.floor;
  const rest = Object.fromEntries(Object.entries(d.layout.floors).filter(([name]) => name !== room));
  return edit(d, { ...d.layout, floors: floor === shipped ? rest : { ...rest, [room]: floor } });
}

/** The piece covering this tile; something standing inside a pod wins over the pod. */
export function pieceAt(layout: LayoutFile, x: number, y: number): number | null {
  const hits = layout.furniture.flatMap((p, i) => {
    const r = pieceRect(p);
    return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h ? [i] : [];
  });
  const solid = hits.filter((i) => !ENCLOSURES.has(layout.furniture[i]!.kind));
  return solid.at(-1) ?? hits.at(-1) ?? null;
}
