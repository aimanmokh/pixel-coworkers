import type { Sprite } from './sprites/format';

/**
 * Wall art drawn for the back wall, re-stepped for the tall left wall (ENG-06). Both walls show a
 * flat thing sheared: the back wall falls half a pixel per pixel to the right, the left wall rises.
 * Mirroring the art would match the slope but swap its light to the right and reverse it (a clock
 * running backwards); instead each pair of columns moves up by two pixels for every pair to the
 * right of the anchor, so the art keeps its light from the top-left and reads the right way round.
 */

/** Sprites hung on walls that get a "-left" variant. */
export const LEFT_WALL_SPRITES: readonly string[] = ['iso-status-board', 'iso-wall-clock', 'iso-wall-frame', 'iso-poster', 'iso-quiet-plaque'];

const pair = (x: number): number => Math.floor(x / 2);

export function leftWallVariant(s: Sprite, name: string): Sprite {
  const width = s.frames[0]?.[0]?.length ?? 0;
  const [ax, ay] = s.anchor;
  const shift = Array.from({ length: width }, (_, x) => -2 * (pair(x) - pair(ax)));
  const top = Math.max(0, -Math.min(...shift));
  const bottom = Math.max(0, ...shift);
  const frames = s.frames.map((rows) => {
    const height = rows.length + top + bottom;
    return Array.from({ length: height }, (_, r) => shift.map((d, x) => rows[r - top - d]?.[x] ?? '.').join(''));
  });
  return { ...s, name, anchor: [ax, ay + top], frames, note: `${s.name} re-stepped for the left wall (sprites/wall-left).` };
}

/** The left-wall variants of the hung sprites found in `sprites`. */
export function leftWallSprites(sprites: ReadonlyMap<string, Sprite>): Sprite[] {
  return LEFT_WALL_SPRITES.flatMap((n) => {
    const s = sprites.get(n);
    return s ? [leftWallVariant(s, `${n}-left`)] : [];
  });
}
