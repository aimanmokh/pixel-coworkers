/**
 * A 3x5 pixel font for the smallest lettering in the scene (the bus's LED destination band): capitals,
 * digits, a dash, a dot and a space. Each glyph is 5 rows of 3 bits; the advance is 4 (1 px gap).
 */

const G: Readonly<Record<string, string>> = {
  A: '010 101 111 101 101', B: '110 101 110 101 110', C: '011 100 100 100 011', D: '110 101 101 101 110',
  E: '111 100 110 100 111', F: '111 100 110 100 100', G: '011 100 101 101 011', H: '101 101 111 101 101',
  I: '111 010 010 010 111', J: '001 001 001 101 010', K: '101 101 110 101 101', L: '100 100 100 100 111',
  M: '101 111 111 101 101', N: '110 101 101 101 101', O: '010 101 101 101 010', P: '110 101 110 100 100',
  Q: '010 101 101 110 011', R: '110 101 110 101 101', S: '011 100 010 001 110', T: '111 010 010 010 010',
  U: '101 101 101 101 111', V: '101 101 101 101 010', W: '101 101 111 111 101', X: '101 101 010 101 101',
  Y: '101 101 010 010 010', Z: '111 001 010 100 111',
  '0': '111 101 101 101 111', '1': '010 110 010 010 111', '2': '110 001 010 100 111', '3': '110 001 010 001 110',
  '4': '101 101 111 001 001', '5': '111 100 110 001 110', '6': '011 100 111 101 111', '7': '111 001 010 010 010',
  '8': '111 101 111 101 111', '9': '111 101 111 001 110',
  '-': '000 000 111 000 000', '.': '000 000 000 000 010', ' ': '000 000 000 000 000',
};

export const TINY_ADVANCE = 4;
export const TINY_HEIGHT = 5;

/** Lit pixels of `text` as (column, row) offsets from its top-left; unknown characters are skipped. */
export function tinyPixels(text: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  [...text.toUpperCase()].forEach((ch, i) => {
    const rows = G[ch]?.split(' ');
    rows?.forEach((bits, r) => [...bits].forEach((b, c) => b === '1' && out.push([i * TINY_ADVANCE + c, r])));
  });
  return out;
}

/** Width of `text` in pixels (no trailing gap). */
export function tinyWidth(text: string): number {
  return text.length === 0 ? 0 : text.length * TINY_ADVANCE - 1;
}
