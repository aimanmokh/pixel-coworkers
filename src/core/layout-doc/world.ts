import type { FloorPlan, WallRun } from '../floorplan';
import type { Room } from '../office';
import type { Tile } from '../path';
import type { PlacedPiece } from '../pieces';
import { pieceRect } from '../pieces';
import { FLOOR_FINISHES, planFromPieces, rectTiles, type FloorShell } from '../plan-derive';
import { addRotation, planTransform, type PlanTransform } from './orient';
import type { LayoutDoc, PieceDoc, RoomDoc, WallDoc, WindowDoc } from './types';

/**
 * A layout document in the WORLD frame: the shell and pieces the simulation and the renderer have
 * always used (street on +y, tall walls on -y and -x, footprint's top-left at (1, 2)). Pieces keep
 * the document's order, so world piece i is document piece i.
 */

export interface WorldLayout {
  readonly shell: FloorShell;
  readonly pieces: readonly PlacedPiece[];
  /** Every outer window, turned into the world frame (the shell's `windows` holds only the back-wall ones). */
  readonly windows: readonly WindowDoc[];
  readonly transform: PlanTransform;
}

const tilesOfWindow = (w: WindowDoc): Tile[] =>
  Array.from({ length: w.len }, (_, i) => (w.side === 'north' || w.side === 'south' ? { x: w.x + i, y: w.y } : { x: w.x, y: w.y + i }));

export function worldWindow(t: PlanTransform, w: WindowDoc): WindowDoc {
  const tiles = tilesOfWindow(w).map(t.tile);
  const x = Math.min(...tiles.map((p) => p.x));
  const y = Math.min(...tiles.map((p) => p.y));
  return { x, y, len: w.len, side: t.side(w.side) };
}

/** Back-wall windows as FloorPlan has them: an x span on the tall wall rows 0-1. */
const legacyWindow = (w: WindowDoc): FloorShell['windows'][number] => ({ x: w.x, y: 0, w: w.len, h: 2 });

export function worldWall(t: PlanTransform, w: WallDoc): WallRun {
  const r = t.rect(w.axis === 'x' ? { x: w.x, y: w.y, w: w.len, h: 1 } : { x: w.x, y: w.y, w: 1, h: w.len });
  const turned = t.orientation === 90 || t.orientation === 270;
  const axis = r.w > 1 ? 'x' : r.h > 1 ? 'y' : turned ? (w.axis === 'x' ? 'y' : 'x') : w.axis;
  return { x: r.x, y: r.y, len: w.len, axis, kind: w.kind };
}

function worldRoom(t: PlanTransform, r: RoomDoc): Room {
  const [first, ...more] = r.rects.map(t.rect);
  return {
    name: r.name,
    rect: first!,
    ...(more.length > 0 ? { more } : {}),
    ...(r.outdoor ? { outdoor: true } : {}),
    floor: r.floor,
    colour: r.colour ?? FLOOR_FINISHES[r.floor] ?? '#c6a475',
  };
}

export function worldPiece(t: PlanTransform, p: PieceDoc): PlacedPiece {
  const rect = t.rect(pieceRect(p));
  const rot = addRotation(p.rot ?? 0, t.orientation);
  return {
    kind: p.kind,
    x: rect.x,
    y: rect.y,
    ...(p.w !== undefined ? { w: p.w, h: p.h! } : {}),
    ...(p.chairs ? { chairs: true } : {}),
    ...(rot !== 0 ? { rot } : {}),
  };
}

export function worldOf(doc: LayoutDoc): WorldLayout {
  const t = planTransform(doc.footprint, doc.orientation);
  const windows = doc.windows.map((w) => worldWindow(t, w));
  const shell: FloorShell = {
    level: 0,
    name: doc.name,
    outline: doc.footprint.map(t.rect),
    rooms: doc.rooms.map((r) => worldRoom(t, r)),
    wallRuns: doc.walls.map((w) => worldWall(t, w)),
    doorways: doc.doorways.map(t.tile),
    standing: (doc.standing ?? []).map(t.slot),
    windows: windows.filter((w) => w.side === 'north').map(legacyWindow),
    entrance: t.tile(doc.entrance),
    ...(doc.gates ? { gates: doc.gates.map(t.slot) } : {}),
    ...(doc.walkways ? { walkways: doc.walkways.map(t.rect) } : {}),
  };
  return { shell, pieces: doc.furniture.map((p) => worldPiece(t, p)), windows, transform: t };
}

/** The floor plan a document describes, in the world frame: what `applyPlan` takes. */
export function docPlan(doc: LayoutDoc): FloorPlan {
  const w = worldOf(doc);
  return planFromPieces(w.shell, w.pieces);
}

/**
 * Footprint tiles on the street-facing edge (the world tile in front of them is outside), in the
 * plan frame, ordered along the street from the world's left: where the entrance may go.
 */
export function streetEdge(doc: LayoutDoc): Tile[] {
  const t = planTransform(doc.footprint, doc.orientation);
  const inside = new Set(doc.footprint.flatMap(rectTiles).map((p) => `${p.x},${p.y}`));
  const world = doc.footprint.flatMap(rectTiles).map(t.tile);
  const front = world.filter((w) => !inside.has(tileKey(t.toPlan({ x: w.x, y: w.y + 1 }))));
  return front.sort((a, b) => a.x - b.x || b.y - a.y).map(t.toPlan);
}

const tileKey = (p: Tile): string => `${p.x},${p.y}`;
