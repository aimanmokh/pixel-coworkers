/**
 * Fits the whiteboard's task rows to the board: one shared size for every row, as large as the
 * longest task allows down to a readable minimum; a task still too long wraps onto two lines;
 * only text that cannot fit even then ends in an ellipsis. Pure, so it is tested without a canvas.
 */

export const MIN_BOARD_FONT = 6;
/** Two lines need this much row height per px of font. */
const LINE_GAP = 1.08;

export interface BoardFit {
  readonly size: number;
  /** One or two lines per row. */
  readonly lines: readonly (readonly string[])[];
}

type Measure = (text: string, size: number) => number;

export function fitBoard(texts: readonly string[], room: number, rowHeight: number, maxSize: number, measure: Measure): BoardFit {
  const widest = Math.max(1, ...texts.map((t) => measure(t, 1)));
  const size = Math.max(MIN_BOARD_FONT, Math.min(maxSize, Math.floor((room / widest) * 10) / 10));
  const twoLines = rowHeight >= 2 * size * LINE_GAP;
  return { size, lines: texts.map((t) => linesFor(t, room, size, twoLines, measure)) };
}

function linesFor(text: string, room: number, size: number, twoLines: boolean, measure: Measure): string[] {
  if (measure(text, size) <= room) return [text];
  if (!twoLines) return [cut(text, room, size, measure)];
  const [first, rest] = split(text, room, size, measure);
  return rest ? [first, measure(rest, size) <= room ? rest : cut(rest, room, size, measure)] : [cut(first, room, size, measure)];
}

/** The most whole words that fit on the first line, and the rest. */
function split(text: string, room: number, size: number, measure: Measure): [string, string] {
  const words = text.split(/\s+/);
  let n = words.length - 1;
  while (n > 1 && measure(words.slice(0, n).join(' '), size) > room) n--;
  return [words.slice(0, n).join(' '), words.slice(n).join(' ')];
}

function cut(text: string, room: number, size: number, measure: Measure): string {
  let n = text.length;
  while (n > 0 && measure(`${text.slice(0, n).trimEnd()}…`, size) > room) n--;
  return `${text.slice(0, n).trimEnd()}…`;
}
