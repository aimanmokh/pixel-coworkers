import type { Tile } from '../core/path';

/**
 * Walk-as-Boss keys: WASD and the arrows move the boss on screen terms (W is up the screen). Up the
 * screen lies between two grid axes in the iso view (isoPoint: +x runs down-right, +y down-left),
 * so a single key alternates steps along both and a two-key combo runs straight along one. Pure.
 */

export interface GridDir {
  readonly dx: -1 | 0 | 1;
  readonly dy: -1 | 0 | 1;
}

const SCREEN: Readonly<Record<string, readonly [number, number]>> = {
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

const norm = (key: string): string => (key.length === 1 ? key.toLowerCase() : key);
const sign = (n: number): -1 | 0 | 1 => (n > 0 ? 1 : n < 0 ? -1 : 0);

export function isSteerKey(key: string): boolean {
  return Object.hasOwn(SCREEN, norm(key));
}

/** The grid direction the held keys point, or null when they point nowhere. */
export function heldDirection(held: ReadonlySet<string>): GridDir | null {
  const keys = new Set([...held].map(norm).filter((k) => Object.hasOwn(SCREEN, k)));
  let sx = 0;
  let sy = 0;
  for (const k of keys) {
    sx += SCREEN[k]![0];
    sy += SCREEN[k]![1];
  }
  const dir = { dx: sign(sign(sx) + sign(sy)), dy: sign(sign(sy) - sign(sx)) };
  return dir.dx === 0 && dir.dy === 0 ? null : dir;
}

/** The next tile toward `dir`: a diagonal takes the axis `parity` picks, or the other one if that is shut. */
export function nextStep(from: Tile, dir: GridDir, parity: number, open: (t: Tile) => boolean): Tile | null {
  const alongX = { x: from.x + dir.dx, y: from.y };
  const alongY = { x: from.x, y: from.y + dir.dy };
  const tries = dir.dx === 0 ? [alongY] : dir.dy === 0 ? [alongX] : parity % 2 === 0 ? [alongX, alongY] : [alongY, alongX];
  return tries.find(open) ?? null;
}
