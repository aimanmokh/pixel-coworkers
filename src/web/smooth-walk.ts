import type { Dir } from '../core/office';
import type { Grid, Tile } from '../core/path';
import { BODY_R, clearLine, stringPull, type Point, type Solid } from './boss-motion';
import { facingFor } from './boss-steer';
import { memo } from './boss-walk';

/**
 * Smooth walking for people in the office. A tile path (findPath) becomes a route: string-pulled
 * like the boss's click walk (boss-motion.ts), so people walk straight runs at any angle and never
 * clip a wall corner or furniture, with the corners rounded where the body still fits. The route
 * also lists the tiles its centre line crosses and where it enters each one, so walkers can still
 * claim one tile at a time in the crowd. A Pacer eases in and out over the route and keeps the
 * walk as long as the tile-by-tile one took. Positions are in tiles (tile centre = x + 0.5). Pure.
 */

export interface Route {
  /** The polyline's points and the distance walked to each one, in tiles. */
  readonly xs: Float64Array;
  readonly ys: Float64Array;
  readonly cum: Float64Array;
  readonly length: number;
  /** Tiles the route crosses after the start, ending on the goal, and the distance each is entered at. */
  readonly tiles: readonly Tile[];
  readonly enter: readonly number[];
  /** How far the tile-by-tile walk went, in tiles (for keeping the same travel time). */
  readonly nominal: number;
}

/** Where on a route someone is, and the way the route heads there (unit vector). */
export interface RoutePoint {
  x: number;
  y: number;
  hx: number;
  hy: number;
}

/** How far before a corner the turn starts, in tiles (less on short legs). */
const CORNER_R = 0.45;
/** Points on each rounded corner. */
const CORNER_STEPS = 4;
const EPS = 1e-9;

const centre = (t: Tile): Point => ({ x: t.x + 0.5, y: t.y + 0.5 });
const dist = (a: Point, b: Point): number => Math.hypot(b.x - a.x, b.y - a.y);

/**
 * What a walker's body may not overlap when straightening a path: off the floor, walls and
 * furniture, and seats the path did not go through (people walk round chairs when there is room).
 */
export function walkSolid(grid: Grid, start: Tile, path: readonly Tile[]): Solid {
  const on = new Set([start, ...path].map((t) => t.y * grid.w + t.x));
  return (x, y) =>
    x < 0 || y < 0 || x >= grid.w || y >= grid.h || grid.blocked(x, y) || ((grid.stepCost?.(x, y) ?? 0) > 0 && !on.has(y * grid.w + x));
}

/** The route from `start` (where the feet are, standing on `startTile`) along a tile path. Once per path. */
export function planRoute(start: Point, startTile: Tile, path: readonly Tile[], grid: Grid): Route {
  const solid = memo(walkSolid(grid, startTile, path), grid.w);
  const steps = [start, ...path.map(centre)];
  const pts = roundCorners(stringPull(steps, BODY_R, solid), solid);
  const xs = Float64Array.from(pts, (p) => p.x);
  const ys = Float64Array.from(pts, (p) => p.y);
  const cum = new Float64Array(pts.length);
  for (let i = 1; i < pts.length; i++) cum[i] = cum[i - 1]! + dist(pts[i - 1]!, pts[i]!);
  let nominal = 0;
  for (let i = 1; i < steps.length; i++) nominal += dist(steps[i - 1]!, steps[i]!);
  const length = cum[pts.length - 1]!;
  const crossed = crossings(pts, cum, startTile, (x, y) => grid.blocked(x, y));
  const goal = path.at(-1);
  if (goal && !sameTile(crossed.tiles.at(-1) ?? startTile, goal)) {
    crossed.tiles.push(goal);
    crossed.enter.push(length);
  }
  return { xs, ys, cum, length, tiles: crossed.tiles, enter: crossed.enter, nominal };
}

const sameTile = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y;

/** Replace each inner corner with a short curve where the whole body clears it; else keep the corner. */
function roundCorners(pts: readonly Point[], solid: Solid): Point[] {
  if (pts.length <= 2) return [...pts];
  const out: Point[] = [pts[0]!];
  for (let i = 1; i < pts.length - 1; i++) {
    const curve = cornerCurve(pts[i - 1]!, pts[i]!, pts[i + 1]!);
    const clear = curve !== null && curve.every((p, k) => clearLine(k === 0 ? out.at(-1)! : curve[k - 1]!, p, BODY_R, solid));
    if (clear) out.push(...curve);
    else out.push(pts[i]!);
  }
  out.push(pts.at(-1)!);
  return out;
}

/** Points along a quadratic curve that cuts the corner at `p` (null for a straight run). */
function cornerCurve(a: Point, p: Point, b: Point): Point[] | null {
  const la = dist(a, p);
  const lb = dist(p, b);
  if (la < EPS || lb < EPS) return null;
  const ua = { x: (p.x - a.x) / la, y: (p.y - a.y) / la };
  const ub = { x: (b.x - p.x) / lb, y: (b.y - p.y) / lb };
  if (ua.x * ub.x + ua.y * ub.y > 0.999) return null;
  const r = Math.min(CORNER_R, la / 2, lb / 2);
  const s = { x: p.x - ua.x * r, y: p.y - ua.y * r };
  const e = { x: p.x + ub.x * r, y: p.y + ub.y * r };
  const out: Point[] = [s];
  for (let k = 1; k <= CORNER_STEPS; k++) {
    const t = k / CORNER_STEPS;
    const u = 1 - t;
    out.push({ x: u * u * s.x + 2 * u * t * p.x + t * t * e.x, y: u * u * s.y + 2 * u * t * p.y + t * t * e.y });
  }
  return out;
}

/** The tiles a polyline's centre line enters, in order, with the distance along it where each starts. */
function crossings(pts: readonly Point[], cum: Float64Array, start: Tile, blocked: Solid): { tiles: Tile[]; enter: number[] } {
  const tiles: Tile[] = [];
  const enter: number[] = [];
  const cell = { x: start.x, y: start.y };
  for (let i = 1; i < pts.length; i++) {
    traverse(pts[i - 1]!, pts[i]!, cell, (t) => {
      const tile = { x: cell.x, y: cell.y };
      if (blocked(tile.x, tile.y) || sameTile(tile, tiles.at(-1) ?? start)) return;
      tiles.push(tile);
      enter.push(cum[i - 1]! + t * (cum[i]! - cum[i - 1]!));
    });
  }
  return { tiles, enter };
}

/** Grid traversal (Amanatides-Woo) from `a` to `b`, moving `cell` and calling `entered(t)` at each new tile. */
function traverse(a: Point, b: Point, cell: { x: number; y: number }, entered: (t: number) => void): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  const firstX = (edge: number, d: number): number => (d === 0 ? Infinity : (edge - a.x) / d);
  const firstY = (edge: number, d: number): number => (d === 0 ? Infinity : (edge - a.y) / d);
  let tx = firstX(sx > 0 ? cell.x + 1 : cell.x, dx);
  let ty = firstY(sy > 0 ? cell.y + 1 : cell.y, dy);
  const stepX = dx === 0 ? Infinity : Math.abs(1 / dx);
  const stepY = dy === 0 ? Infinity : Math.abs(1 / dy);
  while (Math.min(tx, ty) < 1 - EPS) {
    const t = Math.min(tx, ty);
    if (tx <= t + EPS) {
      cell.x += sx;
      tx += stepX;
    }
    if (ty <= t + EPS) {
      cell.y += sy;
      ty += stepY;
    }
    entered(Math.max(0, t));
  }
}

/** Where a route is at distance `s` (tiles), and its heading; `cursor` remembers the segment (s only grows). */
export function sampleAt(route: Route, s: number, cursor: { i: number }, out: RoutePoint): void {
  const last = route.cum.length - 1;
  while (cursor.i < last - 1 && route.cum[cursor.i + 1]! < s) cursor.i += 1;
  const i = Math.min(cursor.i, Math.max(0, last - 1));
  const j = Math.min(i + 1, last);
  const seg = route.cum[j]! - route.cum[i]!;
  const t = seg > EPS ? Math.min(1, Math.max(0, (s - route.cum[i]!) / seg)) : 1;
  const dx = route.xs[j]! - route.xs[i]!;
  const dy = route.ys[j]! - route.ys[i]!;
  out.x = route.xs[i]! + dx * t;
  out.y = route.ys[i]! + dy * t;
  out.hx = seg > EPS ? dx / seg : 0;
  out.hy = seg > EPS ? dy / seg : 0;
}

/**
 * The sprite facing for a walk heading at any angle, as the boss turns (boss-steer.ts): people are
 * drawn facing one of four ways along the grid (the screen diagonals); a heading between two
 * keeps the facing held, so a run along a screen axis does not flicker.
 */
export function walkFacing(v: Point, prev: Dir): Dir {
  return facingFor(v, prev);
}

/** The slowest a walker creeps over the last bit of a walk, as a share of cruising pace. */
const MIN_PACE = 0.15;

/**
 * Easing along a route: speed ramps up from a standstill and down to one at the end, over `ramp`
 * (the distance walked at full pace while ramping). The cruising pace is raised just enough, and
 * scaled to the route's length, that the walk takes as long as the tile-by-tile one.
 */
export class Pacer {
  /** Share of cruising pace right now, 0..1. */
  pace = 0;
  private gain = 1;
  private ramp = 1;

  /** A new route of `length`, replacing a tile walk of `nominal`; keeps the current pace. */
  plan(nominal: number, length: number, ramp: number): void {
    const n = Math.max(nominal, EPS);
    this.ramp = Math.max(Math.min(ramp, n / 3), EPS);
    this.gain = (length / n) * (n / (n - this.ramp));
  }

  /** Distance to move this frame for a nominal `budget`, with `left` still to go. */
  step(budget: number, left: number): number {
    const was = this.pace;
    const up = Math.min(1, was + budget / this.ramp);
    const brake = Math.sqrt((2 * Math.max(0, left)) / (this.gain * this.ramp));
    this.pace = Math.max(MIN_PACE, Math.min(up, brake));
    const mean = this.pace > was ? (this.pace + was) / 2 : this.pace;
    return Math.min(Math.max(0, left), budget * this.gain * mean);
  }

  /** Stopped (held up, or the walk was dropped). */
  halt(): void {
    this.pace = 0;
  }
}
