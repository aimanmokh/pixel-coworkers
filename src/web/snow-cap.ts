/**
 * Where snow settles on a sprite frame (its text rows): on every pixel with open air above it, so
 * each branch, roof edge and hedge top carries a line of snow. On a broad top (solid to both sides)
 * it lies `depth` pixels deep over a cool shade row; a thin twig keeps one pixel, never eaten. A
 * jagged top (a clipped hedge) can take a blanket instead, following its silhouette. Pure.
 */

const EMPTY = '.';
const GLOW = '*';

export interface SnowCell {
  readonly x: number;
  readonly y: number;
  /** The cool shaded underside of the snow layer rather than its lit top. */
  readonly shade: boolean;
}

const solid = (rows: readonly string[], x: number, y: number): boolean => {
  const ch = rows[y]?.[x];
  return ch !== undefined && ch !== EMPTY && ch !== GLOW;
};

/** How far down a broad top's snow reaches at (x, y), and whether a shade row fits under it. */
function layerAt(rows: readonly string[], x: number, y: number, depth: number): SnowCell[] {
  const broad = solid(rows, x - 1, y) && solid(rows, x + 1, y);
  if (!broad) return [{ x, y, shade: false }];
  const out: SnowCell[] = [];
  let k = 0;
  while (k < depth && solid(rows, x, y + k)) out.push({ x, y: y + k++, shade: false });
  if (k === depth && solid(rows, x, y + k)) out.push({ x, y: y + k, shade: true });
  return out;
}

/** A blanket `blanket` pixels deep from the top of each column, over its shade row (jagged tops: hedges, roofs). */
function blanketAt(rows: readonly string[], x: number, blanket: number): SnowCell[] {
  const top = rows.findIndex((_, y) => solid(rows, x, y));
  if (top < 0 || blanket <= 0) return [];
  const out: SnowCell[] = [];
  let k = 0;
  while (k < blanket && solid(rows, x, top + k)) out.push({ x, y: top + k++, shade: false });
  if (k === blanket && solid(rows, x, top + k)) out.push({ x, y: top + k, shade: true });
  return out;
}

/** Every snow pixel of a frame: the blanket first (it wins over a shade row from a lower edge), then each upward-facing edge. */
export function snowCapCells(rows: readonly string[], depth: number, blanket = 0): SnowCell[] {
  const cells = new Map<string, SnowCell>();
  const add = (c: SnowCell): void => {
    const key = `${c.x},${c.y}`;
    if (!cells.has(key)) cells.set(key, c);
  };
  const width = Math.max(0, ...rows.map((r) => r.length));
  for (let x = 0; x < width; x++) blanketAt(rows, x, blanket).forEach(add);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (solid(rows, x, y) && !solid(rows, x, y - 1)) layerAt(rows, x, y, depth).forEach(add);
    }
  });
  return [...cells.values()];
}
