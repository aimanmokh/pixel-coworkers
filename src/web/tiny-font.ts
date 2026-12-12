/**
 * A 3x5 pixel font for text that has to fit on furniture: the arcade's score, the mail-room plate,
 * the ticker under the logo. Capitals, digits and a few marks; anything else is a gap.
 */

export const TINY_W = 3;
export const TINY_H = 5;
export const TINY_ADVANCE = 4;

/** Each glyph is five rows of three columns, '#' lit. */
const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['##.', '..#', '.#.', '#..', '###'],
  '3': ['##.', '..#', '.#.', '..#', '##.'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '##.', '..#', '##.'],
  '6': ['.##', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '##.'],
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  C: ['.##', '#..', '#..', '#..', '.##'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.##', '#..', '#.#', '#.#', '.##'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  J: ['..#', '..#', '..#', '#.#', '.#.'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#.#', '###', '###', '#.#', '#.#'],
  N: ['##.', '#.#', '#.#', '#.#', '#.#'],
  O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  P: ['##.', '#.#', '##.', '#..', '#..'],
  Q: ['.#.', '#.#', '#.#', '##.', '.##'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  W: ['#.#', '#.#', '###', '###', '#.#'],
  X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  Z: ['###', '..#', '.#.', '#..', '###'],
  '-': ['...', '...', '###', '...', '...'],
  '.': ['...', '...', '...', '...', '.#.'],
  ':': ['...', '.#.', '...', '.#.', '...'],
  '/': ['..#', '..#', '.#.', '#..', '#..'],
  '&': ['.#.', '#.#', '.#.', '#.#', '.##'],
  '!': ['.#.', '.#.', '.#.', '...', '.#.'],
  '?': ['##.', '..#', '.#.', '...', '.#.'],
};

/** Does the font draw this character (spaces count, as a gap)? */
export function tinyKnows(ch: string): boolean {
  return ch === ' ' || GLYPHS[ch.toUpperCase()] !== undefined;
}

/** Width in pixels of `text` set in the tiny font. */
export function tinyWidth(text: string): number {
  return text.length === 0 ? 0 : text.length * TINY_ADVANCE - 1;
}

/** Lit pixels of `text` with its top-left at (0, 0), upper-cased; unknown characters leave a gap. */
export function tinyPixels(text: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  [...text.toUpperCase()].forEach((ch, i) => {
    const rows = GLYPHS[ch];
    if (!rows) return;
    rows.forEach((row, y) => {
      for (let x = 0; x < TINY_W; x++) if (row[x] === '#') out.push([i * TINY_ADVANCE + x, y]);
    });
  });
  return out;
}

/** Text on a +y face (the x-z plane): each column drops half a pixel per pixel along it, like the face. */
export function shearAlongX(pts: ReadonlyArray<readonly [number, number]>): Array<[number, number]> {
  return pts.map(([x, y]) => [x, y + Math.floor(x / 2)]);
}

/**
 * Text set on a sloping face one whole glyph at a time: each glyph stays square and steps half its
 * start column down (`slope` 1, a +y face) or up (`slope` -1, a +x face). At 3x5 a per-pixel shear
 * breaks the letters apart; stepping them keeps every one readable.
 */
export function tinyStepped(text: string, slope: 1 | -1): Array<[number, number]> {
  return tinyPixels(text).map(([x, y]) => {
    const start = Math.floor(x / TINY_ADVANCE) * TINY_ADVANCE;
    return [x, y + slope * Math.floor(start / 2)];
  });
}

/** Glyph height, under the name the street signs use. */
export const TINY_HEIGHT = TINY_H;
