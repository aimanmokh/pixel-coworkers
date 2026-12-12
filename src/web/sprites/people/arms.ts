import { at, GEO, type Build, type Pt, type Stamp, type View } from './kit';

/**
 * Arms hanging at the sides, with a forearm swing of -1, 0 or +1 px (walk, idle). Upper arm on
 * rows neck+2..neck+5, forearm and hand below. The swung hand rises 1 px (arc).
 *
 * Side 'L' = screen-left arm, 'R' = screen-right arm. Which one is near depends on the view:
 * se: L is near (in front of the torso when it crosses), ne: R is near.
 */
export type Side = 'L' | 'R';

const DOWN_L = ['OTTt', 'OTTt', 'OttO', 'OYZO', 'OYZO', 'OYZO', 'OYZO', 'OSsO', 'OSsO', '.OOO'];
const DOWN_R = ['tTtO', 'tTtO', 'OttO', 'OYZO', 'OYZO', 'OYZO', 'OYZO', 'OSsO', 'OSsO', 'OOO.'];
const FWD_L = ['OTTt.', 'OTTt.', 'OttO.', 'OYZO.', '.OYZO', '.OYZO', '.OSsO', '.OSsO', '..OO.'];
const BACK_L = ['.OTTt', '.OTTt', '.OttO', '.OYZO', 'OYZO.', 'OYZO.', 'OSsO.', 'OSsO.', '.OO..'];
const FWD_R = ['tTtO.', 'tTtO.', 'OttO.', 'OYZO.', '.OYZO', '.OYZO', '.OSsO', '.OSsO', '..OO.'];
const BACK_R = ['.tTtO', '.tTtO', '.OttO', '.OYZO', 'OYZO.', 'OYZO.', 'OSsO.', 'OSsO.', '.OO..'];

export interface ArmOut {
  readonly stamp: Stamp;
  /** back: behind the torso; side: beside it; front: crosses in front of it. */
  readonly z: 'back' | 'side' | 'front';
}

export function hangingArm(build: Build, view: View, side: Side, swing: -1 | 0 | 1, [nx, ny]: Pt): ArmOut {
  const g = GEO[build];
  const dx = nx - 12;
  const y = ny + 2;
  if (side === 'L') {
    const x = g.armL + dx;
    if (swing === 0) return { stamp: at(DOWN_L, x, y), z: 'side' };
    if (swing === 1) return { stamp: at(FWD_L, x, y), z: view === 'se' ? 'front' : 'back' };
    return { stamp: at(BACK_L, x - 1, y), z: 'side' };
  }
  const x = g.armR + dx;
  if (swing === 0) return { stamp: at(DOWN_R, x, y), z: 'side' };
  if (swing === 1) return { stamp: at(FWD_R, x, y), z: 'side' };
  return { stamp: at(BACK_R, x - 1, y), z: view === 'ne' ? 'front' : 'back' };
}

/** Sorts arm outputs into FrameSpec buckets. */
export function sortArms(arms: readonly ArmOut[]): { back: Stamp[]; side: Stamp[]; front: Stamp[] } {
  return {
    back: arms.filter((a) => a.z === 'back').map((a) => a.stamp),
    side: arms.filter((a) => a.z === 'side').map((a) => a.stamp),
    front: arms.filter((a) => a.z === 'front').map((a) => a.stamp),
  };
}
