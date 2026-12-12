import { clamp01 } from './mix-rules';

/**
 * "You hear what you see" (docs/SOUND.md): a world point becomes a gain and a stereo pan from the
 * camera view. On screen near the centre is loudest, the screen edge quieter, off screen silent.
 * Zoomed out to the whole building, world sounds fade away and only beds and status cues remain.
 */

export interface AudioView {
  /** Device pixels per scene pixel now, and at the fit framing. */
  readonly scale: number;
  readonly fitScale: number;
  readonly ox: number;
  readonly oy: number;
  readonly width: number;
  readonly height: number;
  /** Top-down world pixels to scene pixels (the iso projection). */
  readonly project: (x: number, y: number) => readonly [number, number];
}

export interface WorldPoint {
  readonly x: number;
  readonly y: number;
}

/** World sounds follow the camera; status cues always play; beds play while their place is on screen. */
export type Placement = 'world' | 'status' | 'bed';

export interface Mix {
  readonly gain: number;
  readonly pan: number;
}

/** Below this zoom (a multiple of the fit) world sounds are silent; from ZOOM_FULL they play at full level. */
export const ZOOM_SILENT = 0.85;
export const ZOOM_FULL = 1.8;
/** How far off the edge (in half-screens) a bed's place still counts as in view. */
const BED_MARGIN = 0.15;

/** Where a world point lands on screen: 0 at the centre, ±1 at the edges. */
export function screenOffset(v: AudioView, x: number, y: number): [number, number] {
  const [px, py] = v.project(x, y);
  const sx = px * v.scale + v.ox;
  const sy = py * v.scale + v.oy;
  return [(sx - v.width / 2) / (v.width / 2), (sy - v.height / 2) / (v.height / 2)];
}

export function zoomGain(zoom: number): number {
  return clamp01((zoom - ZOOM_SILENT) / (ZOOM_FULL - ZOOM_SILENT));
}

const inside = (dx: number, dy: number, margin: number): boolean => Math.abs(dx) <= 1 + margin && Math.abs(dy) <= 1 + margin;
const round = (n: number): number => Math.round(n * 1000) / 1000 || 0;

export function spatialMix(v: AudioView, at: WorldPoint | null, placement: Placement): Mix {
  if (!at) return { gain: placement === 'world' ? 0 : 1, pan: 0 };
  const [dx, dy] = screenOffset(v, at.x, at.y);
  const r = Math.min(1, Math.hypot(dx, dy));
  if (placement === 'status') return { gain: 1, pan: inside(dx, dy, 0) ? round(dx * 0.6) : 0 };
  if (placement === 'bed') {
    if (!inside(dx, dy, BED_MARGIN)) return { gain: 0, pan: 0 };
    return { gain: round(1 - 0.4 * r), pan: round(Math.max(-1, Math.min(1, dx)) * 0.5) };
  }
  if (!inside(dx, dy, 0)) return { gain: 0, pan: 0 };
  return { gain: round((1 - 0.55 * r) * zoomGain(v.scale / v.fitScale)), pan: round(dx * 0.8) };
}
