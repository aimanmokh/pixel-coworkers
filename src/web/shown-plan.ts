import { FLOORS, PLAN_VERSION, ROOM_SIGNS, WORLD_WINDOWS } from '../core/building';
import type { FloorPlan } from '../core/floorplan';
import type { WindowDoc } from '../core/layout-doc/types';
import { wallSegments, type WallTile } from '../core/office';
import { planGrid } from '../core/plan-grid';
import { roomSigns, type RoomSign } from '../core/room-signs';

/**
 * The plan being drawn: the live office, or the layout editor's draft while it is open. The
 * simulation always uses the live office; only the picture follows the draft.
 */

let preview: FloorPlan | null = null;
let previewWindows: readonly WindowDoc[] | null = null;
let previewVersion = 0;

export function shownPlan(): FloorPlan {
  return preview ?? FLOORS[0]!;
}

/** Draw this plan (and these outer windows, in the world frame) in place of the live office; null draws the office. */
export function setPreviewPlan(plan: FloorPlan | null, windows: readonly WindowDoc[] | null = null): void {
  if (!plan) signs = null;
  preview = plan;
  previewWindows = plan ? windows : null;
  previewVersion += 1;
}

/** Every outer window of the drawn office, in the world frame: the draft's while editing (windows are not in a FloorPlan). */
export function shownWindows(): readonly WindowDoc[] {
  return previewWindows ?? WORLD_WINDOWS;
}

/** Changes whenever the drawn plan does, so cached drawings (the floor) know to redraw. */
export function shownVersion(): string {
  return `${PLAN_VERSION}:${previewVersion}`;
}

/** The same, as a number: cheap to compare every frame. */
export function shownStamp(): number {
  return PLAN_VERSION * 1_000_000 + previewVersion;
}

let walls: { stamp: number; tiles: readonly WallTile[] } | null = null;

/** The interior wall tiles of the drawn plan (doorways marked): the draft's walls while editing, not the live office's. */
export function shownWalls(): readonly WallTile[] {
  const stamp = shownStamp();
  if (walls?.stamp !== stamp) {
    const plan = shownPlan();
    walls = { stamp, tiles: wallSegments(plan.wallRuns, plan.doorways) };
  }
  return walls.tiles;
}

/** Edits closer together than this keep the room names already worked out (they cost tens of ms): they catch up once the draft settles. */
const SIGNS_SETTLE_MS = 300;
let signs: { stamp: number; signs: readonly RoomSign[] } | null = null;
let signsVer = 0;
let pending = { stamp: -1, since: 0 };

function refreshSigns(preview: FloorPlan, now: number): readonly RoomSign[] {
  const stamp = shownStamp();
  if (signs?.stamp === stamp) return signs.signs;
  if (pending.stamp !== stamp) pending = { stamp, since: now };
  if (signs && now - pending.since < SIGNS_SETTLE_MS) return signs.signs;
  signs = { stamp, signs: roomSigns(preview, planGrid(preview).grid.blocked) };
  signsVer += 1;
  return signs.signs;
}

/** Where each room's name goes in the drawn plan: the draft's rooms while editing (new and renamed ones too), not the live office's. */
export function shownSigns(now = performance.now()): readonly RoomSign[] {
  return preview ? refreshSigns(preview, now) : ROOM_SIGNS;
}

/** Changes whenever the names shownSigns gives do, so the cached floor knows to redraw. */
export function signsVersion(now = performance.now()): number {
  if (preview) refreshSigns(preview, now);
  return signsVer;
}
