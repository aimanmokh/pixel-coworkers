import type { Desk, Dir, Furniture, Rect, Room, Slot, SlotStation, WallKind } from './office';
import type { Tile } from './path';

/**
 * One storey of the office building in its own local tile coordinates (x 0..COLS-1,
 * y 0..ROWS-1, same frame as F1 in office.ts): rows 0-1 back wall, x 0 left
 * wall, RIGHT_WALL the right wall with the lift doors at (RIGHT_WALL, 4) and
 * (RIGHT_WALL, 5), ROWS-1 the cut-away front wall. The building stacks the
 * plans and joins them through the lift.
 */
export interface FloorPlan {
  /** 0 = ground, 1 = F1, 2 = F2. */
  readonly level: number;
  readonly name: string;
  /** Which building this is, as saved layouts name it (layout-file `buildingOf`); the name when left out. */
  readonly building?: string;
  readonly rooms: readonly Room[];
  /**
   * The storey's footprint: the union of these rects is inside the building.
   * It need not be a box: notches, setbacks and wings are fine. Outer walls
   * follow its edges. It must include the lift landing tiles (32,4) and (32,5).
   */
  readonly outline: readonly Rect[];
  /** Interior wall runs; doorway tiles listed in `doorways` are cut out of them. */
  readonly wallRuns: readonly WallRun[];
  readonly doorways: readonly Tile[];
  readonly furniture: readonly Furniture[];
  /** Station slots that live on this floor (a station lives on exactly one floor). */
  readonly slots: Partial<Record<SlotStation, readonly Slot[]>>;
  /** Main-agent desks (F1 only). */
  readonly desks: readonly Desk[];
  /** Chairs for hired subagents on this floor, best first. */
  readonly seats: readonly Slot[];
  /** Standing room when every chair is taken. */
  readonly standing: readonly Slot[];
  /** Windows on the back wall. */
  readonly windows: readonly Rect[];
  /** Where someone arriving from the street appears (ground floor only). */
  readonly entrance?: Tile;
  /**
   * Ways out onto the grounds besides the entrance (SITE-09): a gate in an open-air room's rail. (x, y)
   * is the room's tile inside the gate; `face` is the side it opens to ('right': onto x + 1).
   */
  readonly gates?: readonly Slot[];
  /** Main walking lines (door to door, door to counter) that furniture and chairs keep clear. */
  readonly walkways?: readonly Rect[];
}

export interface WallRun {
  readonly x: number;
  readonly y: number;
  readonly len: number;
  readonly axis: 'x' | 'y';
  readonly kind: WallKind;
}

export type { Dir };
