/**
 * Sprites are drawn as text: one character per pixel, each character a colour
 * from the shared palette ('.' is transparent). Every sprite can have several
 * frames for animation. All art in Pixel Coworkers is original and made this way.
 */

export type Palette = Readonly<Record<string, string>>;

export interface Sprite {
  /** Unique, kebab-case, e.g. "desk", "plant-fern", "dog-walk-side". */
  readonly name: string;
  /** Pixel inside the sprite that sits on the tile's anchor (usually bottom-centre of the footprint). */
  readonly anchor: readonly [x: number, y: number];
  /** Each frame is a list of equal-length rows. All frames share one size. */
  readonly frames: readonly (readonly string[])[];
  /** Playback speed for animated sprites (frames per second). */
  readonly fps?: number;
  /** Short note on what it is and where it goes. */
  readonly note?: string;
  /** Colours for this sprite's keys (filled in from its set's palette). */
  readonly palette?: Palette;
}

export interface SpriteSet {
  readonly title: string;
  readonly sprites: readonly Sprite[];
  /** The set's own colours; when given, its sprites use these keys instead of the master palette. */
  readonly palette?: Palette;
}

export const TRANSPARENT = '.';

/** Problems that would make a sprite render wrong. Empty means valid. */
export function validate(set: SpriteSet, palette: Palette): string[] {
  const problems: string[] = [];
  const names = new Set<string>();
  for (const s of set.sprites) {
    if (names.has(s.name)) problems.push(`${s.name}: duplicate name`);
    names.add(s.name);
    if (s.frames.length === 0) problems.push(`${s.name}: no frames`);
    const h = s.frames[0]?.length ?? 0;
    const w = s.frames[0]?.[0]?.length ?? 0;
    s.frames.forEach((frame, fi) => {
      if (frame.length !== h) problems.push(`${s.name} frame ${fi}: ${frame.length} rows, expected ${h}`);
      frame.forEach((row, ri) => {
        if (row.length !== w) problems.push(`${s.name} frame ${fi} row ${ri}: width ${row.length}, expected ${w}`);
        for (const ch of row) {
          if (ch !== TRANSPARENT && palette[ch] === undefined) problems.push(`${s.name} frame ${fi} row ${ri}: unknown colour '${ch}'`);
        }
      });
    });
    const [ax, ay] = s.anchor;
    if (ax < 0 || ay < 0 || ax > w || ay > h) problems.push(`${s.name}: anchor outside the sprite`);
  }
  return problems;
}
