import type { FloorPlan } from '../core/floorplan';
import { roomTypeAt } from '../core/room-types';
import { TILE } from '../core/office';
import type { AgentEvent } from '../core/types';
import type { Character } from './character';
import { LobbyLife, type Occupancy, type Who } from './lobby-life';
import type { LobbyView } from './world';

/**
 * Glue between the office's characters and the lobby's memory (lobby-life): who an event belongs
 * to, which rooms are occupied, which lobby places are in use, and the view the renderer reads.
 * Kept out of main.ts so main stays small.
 */

export const lobbyLife = new LobbyLife();

/** The lead an event belongs to, and whether it came from a helper. */
export function whoOf(ev: AgentEvent, chars: ReadonlyMap<string, Character>): Who {
  if (ev.t === 'subagent_start') return { lead: ev.parent, helper: true };
  const parent = chars.get(ev.sid)?.parent ?? null;
  return parent ? { lead: parent, helper: true } : { lead: ev.sid, helper: false };
}

const tileOf = (c: Character): [number, number] => [c.x / TILE, (c.y - 6) / TILE];
const inRect = (x: number, y: number, r: { x: number; y: number; w: number; h: number }): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** The room a tile point is in (first match, like the floor paint). */
export function roomAt(plan: FloorPlan, x: number, y: number): string | null {
  const room = plan.rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => inRect(x, y, q)));
  return room?.name ?? null;
}

/** Rooms with at least one visible person in them. */
export function occupiedRooms(plan: FloorPlan, spots: readonly (readonly [number, number])[]): Set<string> {
  const out = new Set<string>();
  for (const [x, y] of spots) {
    const name = roomAt(plan, x, y);
    if (name) out.add(name);
  }
  return out;
}

const near = (spots: readonly (readonly [number, number])[], x: number, y: number): boolean => spots.some(([px, py]) => Math.abs(px - (x + 0.5)) < 0.6 && Math.abs(py - (y + 0.5)) < 0.6);

/** Which lobby places are in use: someone inside the pod's ring, at the ping-pong ends, on the waiting sofa's front or at a kiosk. */
export function occupancy(plan: FloorPlan, spots: readonly (readonly [number, number])[]): Occupancy {
  const pod = plan.furniture.find((f) => f.kind === 'pod');
  const inner = pod ? { x: pod.rect.x + 1, y: pod.rect.y + 1, w: pod.rect.w - 2, h: pod.rect.h - 2 } : null;
  const sofa = plan.furniture.find((f) => f.kind === 'sofa' && roomTypeAt(plan, f.rect.x, f.rect.y) === 'lobby');
  return {
    pod: inner !== null && spots.some(([x, y]) => inRect(x, y, inner)),
    pingpong: (plan.slots.pingpong ?? []).length > 0 && (plan.slots.pingpong ?? []).every((s) => near(spots, s.x, s.y)),
    sofa: sofa !== undefined && spots.some(([x, y]) => inRect(x, y, { x: sofa.rect.x, y: sofa.rect.y, w: sofa.rect.w + 1, h: sofa.rect.h })),
    kiosk: (plan.slots.kiosk ?? []).some((s) => near(spots, s.x, s.y)),
  };
}

/** Everything the renderer needs: the occupied rooms and the lobby view, after noting who is where. */
export function lobbyWorld(plan: FloorPlan, all: readonly Character[], now: number): { occupied: Set<string>; lobby: LobbyView } {
  const shown = all.filter((c) => !c.isHidden(now));
  const spots = shown.map(tileOf);
  const inUse = occupancy(plan, spots);
  lobbyLife.observe(now, inUse);
  const shirts = new Map(all.filter((c) => !c.isSubagent()).map((c) => [c.sid, c.palette.shirt] as const));
  const people = shown.map((c) => {
    const [x, y] = tileOf(c);
    return { x, y, waiting: c.isWaiting(now) };
  });
  return { occupied: occupiedRooms(plan, spots), lobby: { ...lobbyLife.view(now), shirts, people, inUse } };
}
