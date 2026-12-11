export interface Tile {
  readonly x: number;
  readonly y: number;
}

export interface Grid {
  readonly w: number;
  readonly h: number;
  blocked(x: number, y: number): boolean;
}

const DIRS: readonly Tile[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

/**
 * A* on a 4-connected tile grid. Returns the tiles to step through,
 * excluding the start and including the goal, or null if unreachable.
 */
export function findPath(grid: Grid, from: Tile, to: Tile): Tile[] | null {
  if (from.x === to.x && from.y === to.y) return [];
  if (grid.blocked(to.x, to.y)) return null;

  const key = (x: number, y: number): number => y * grid.w + x;
  const h = (x: number, y: number): number => Math.abs(x - to.x) + Math.abs(y - to.y);
  const cost = new Map<number, number>([[key(from.x, from.y), 0]]);
  const prev = new Map<number, number>();
  const open: Array<{ k: number; x: number; y: number; f: number }> = [
    { k: key(from.x, from.y), x: from.x, y: from.y, f: h(from.x, from.y) },
  ];

  while (open.length > 0) {
    open.sort((p, q) => p.f - q.f);
    const cur = open.shift()!;
    if (cur.x === to.x && cur.y === to.y) return rebuild(prev, cur.k, key(from.x, from.y), grid.w);
    const g = cost.get(cur.k)! + 1;
    for (const d of DIRS) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (nx < 0 || ny < 0 || nx >= grid.w || ny >= grid.h || grid.blocked(nx, ny)) continue;
      const nk = key(nx, ny);
      if (g >= (cost.get(nk) ?? Infinity)) continue;
      cost.set(nk, g);
      prev.set(nk, cur.k);
      open.push({ k: nk, x: nx, y: ny, f: g + h(nx, ny) });
    }
  }
  return null;
}

function rebuild(prev: ReadonlyMap<number, number>, end: number, start: number, w: number): Tile[] {
  const out: Tile[] = [];
  for (let k: number | undefined = end; k !== undefined && k !== start; k = prev.get(k)) {
    out.push({ x: k % w, y: Math.floor(k / w) });
  }
  return out.reverse();
}
