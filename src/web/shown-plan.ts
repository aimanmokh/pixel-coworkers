import { FLOORS, PLAN_VERSION } from '../core/building';
import type { FloorPlan } from '../core/floorplan';
import { wallSegments, type WallTile } from '../core/office';

/**
 * The plan being drawn: the live office, or the layout editor's draft while it is open. The
 * simulation always uses the live office; only the picture follows the draft.
 */

let preview: FloorPlan | null = null;
let previewVersion = 0;

export function shownPlan(): FloorPlan {
  return preview ?? FLOORS[0]!;
}

export function setPreviewPlan(plan: FloorPlan | null): void {
  preview = plan;
  previewVersion += 1;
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
