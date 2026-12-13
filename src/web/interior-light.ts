import type { FloorPlan } from '../core/floorplan';
import { firstRoomOfType } from '../core/room-types';
import { drawSprite, hasSprite } from './atlas';
import { isoPoint } from './iso-proj';

/**
 * Night light from the interior's fixed fittings that are not lamps on the floor: the lobby feature
 * wall's warm strip (and the pool it throws), the spine's ceiling lights, a warm pool on the deck
 * under the terrace's festoons. Pools go through iso-light with the back rooms' (backroomPools).
 */

export interface Pool {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly colour: string;
  readonly strength: number;
}

const WARM = '#ffcf8a';
const CEILING = '#ffe2a8';
/** The spine's ceiling lights hang this many tiles apart. */
const SPINE_STEP = 6;

/** Pools from the feature wall, the spine's ceiling lights and the terrace festoons. */
export function interiorPools(plan: FloorPlan): Pool[] {
  return [...featureWallPools(plan), ...spinePools(plan), ...festoonPools(plan)];
}

function featureWallPools(plan: FloorPlan): Pool[] {
  return plan.furniture
    .filter((f) => f.kind === 'logoWall' && f.rect.w >= 5)
    .map((f) => ({ x: f.rect.x + f.rect.w / 2, y: f.rect.y + 1.4, r: 2.4, colour: WARM, strength: 0.2 }));
}

/** One light every SPINE_STEP tiles down the middle of the spine, from a tile in from its back end. */
export function spinePools(plan: FloorPlan): Pool[] {
  const spine = firstRoomOfType(plan, 'corridor')?.rect;
  if (!spine) return [];
  const out: Pool[] = [];
  if (spine.w > spine.h) {
    for (let x = spine.x + 2; x < spine.x + spine.w - 1; x += SPINE_STEP) out.push({ x, y: spine.y + spine.h / 2, r: 1.5, colour: CEILING, strength: 0.24 });
    return out;
  }
  for (let y = spine.y + 2; y < spine.y + spine.h - 1; y += SPINE_STEP) out.push({ x: spine.x + spine.w / 2, y, r: 1.5, colour: CEILING, strength: 0.24 });
  return out;
}

function festoonPools(plan: FloorPlan): Pool[] {
  return plan.furniture
    .filter((f) => f.kind === 'pergola')
    .map((f) => ({ x: f.rect.x + f.rect.w / 2, y: f.rect.y + f.rect.h / 2 + 0.3, r: 1.8, colour: WARM, strength: 0.22 }));
}

/** Lit parts redrawn over the night tint: the feature wall's strip and name. */
export function drawInteriorGlow(ctx: CanvasRenderingContext2D, plan: FloorPlan): void {
  for (const f of plan.furniture) {
    if (f.kind !== 'logoWall' || f.rect.w !== 5 || !hasSprite('iso-logo-wall-5-glow')) continue;
    drawSprite(ctx, 'iso-logo-wall-5-glow', ...isoPoint(f.rect.x, f.rect.y));
  }
}
