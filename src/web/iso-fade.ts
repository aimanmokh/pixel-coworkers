import type { FurnitureKind } from '../core/office';
import { HALF_H, HALF_W } from './iso-proj';

/**
 * Detail never hides the point (STANDARD 7), one rule for furniture and walls alike: when a tall
 * piece or a cut-away wall really covers someone who matters (a lead, someone waiting on you, the
 * person you follow or hover) standing strictly behind it, in its own room, the piece stays solid
 * and the hidden body shows through it as a shirt-coloured outline (iso-xray.ts), eased in and out.
 * This file is the pure geometry and the easing; nothing here touches a canvas.
 */

/** Pieces that rise less than this (px above their north corner) never hide anyone enough to matter. */
export const TALL_PX = 28;

/** Never shown through: the logo wall is the lobby's face, and a terminal is desk-high but for its screen (FRONT-07, ENG-09). */
const SOLID_ALWAYS: ReadonlySet<FurnitureKind> = new Set(['logoWall', 'terminal']);

/** May a piece of this kind, standing `rise` px, show someone it hides through itself? */
export function canShowThrough(kind: FurnitureKind, rise: number): boolean {
  return rise >= TALL_PX && !SOLID_ALWAYS.has(kind);
}
/** A person's height on screen and half their width, in px. */
const PERSON_PX = 34;
const PERSON_HALF_W = 6;
/** A real overlap: at least this many columns of the body covered by at least MIN_DOWN px each. */
const MIN_ACROSS = 8;
const MIN_DOWN = 10;
/** How long the outline takes to come and go, in ms. */
export const EASE_MS = 200;

type Box = readonly [x0: number, y0: number, x1: number, y1: number];

/** Someone who may show through what stands in front of them. */
export interface FadeTarget {
  /** Tile position of the person's feet. */
  readonly x: number;
  readonly y: number;
  /** The room they stand in, or null outside any room. */
  readonly room: string | null;
}

/** On the -x or -y side of the footprint and on neither +x nor +y side: strictly behind it. */
export function behind(b: Box, p: FadeTarget): boolean {
  return p.x < b[2] && p.y < b[3] && (p.x < b[0] || p.y < b[1]);
}

/** The piece's screen span [top, bottom] at screen column u (tile units of x - y), or null. */
function spanAt(b: Box, height: number, u: number): [number, number] | null {
  const lo = Math.max(b[0], b[1] + u);
  const hi = Math.min(b[2], b[3] + u);
  if (lo > hi) return null;
  return [(2 * lo - u) * HALF_H - height, (2 * hi - u) * HALF_H];
}

/** How many screen columns of the person's body the piece covers by at least MIN_DOWN px. */
export function coveredColumns(b: Box, height: number, p: FadeTarget): number {
  const col = (p.x - p.y) * HALF_W;
  const feet = (p.x + p.y) * HALF_H;
  let n = 0;
  for (let dx = -PERSON_HALF_W; dx <= PERSON_HALF_W; dx++) {
    const span = spanAt(b, height, (col + dx) / HALF_W);
    if (span && Math.min(span[1], feet) - Math.max(span[0], feet - PERSON_PX) >= MIN_DOWN) n++;
  }
  return n;
}

/**
 * Does a piece (footprint `b`, rising `height` px, standing in `room`, or null for a wall that
 * belongs to no one room) really hide this person? Strictly behind it, in the same room, and
 * covering a real part of the body, not a sliver at its side.
 */
export function hides(b: Box, height: number, room: string | null, p: FadeTarget): boolean {
  if (height < TALL_PX || !behind(b, p)) return false;
  if (room !== null && p.room !== room) return false;
  return coveredColumns(b, height, p) >= MIN_ACROSS;
}

/** Eases each (piece, person) pair toward shown or gone over EASE_MS, from frame to frame. */
export class FadeEase {
  private readonly level = new Map<string, { v: number; at: number }>();

  /** The pair's strength now (0..1), moving toward 1 while hidden and toward 0 once not. */
  step(key: string, hidden: boolean, now: number): number {
    const was = this.level.get(key) ?? { v: 0, at: now };
    const dv = Math.max(0, now - was.at) / EASE_MS;
    const v = hidden ? Math.min(1, was.v + dv) : Math.max(0, was.v - dv);
    if (v === 0 && !hidden) this.level.delete(key);
    else this.level.set(key, { v, at: now });
    return v;
  }
}
