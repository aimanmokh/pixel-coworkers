export interface Tile {
  readonly x: number;
  readonly y: number;
}

export interface Grid {
  readonly w: number;
  readonly h: number;
  /** The grid's top-left tile, when it is not (0, 0): the site round the office reaches left of it. */
  readonly origin?: Tile;
  blocked(x: number, y: number): boolean;
  /** Extra one-hop neighbours, such as the same lift cab tile on another floor. */
  links?(x: number, y: number): readonly Tile[];
  /** Cost of taking a link, in tiles walked (default 1). */
  readonly linkCost?: number;
  /** Extra cost of stepping onto a tile (a chair: walked round when there is room); never charged for the goal. */
  stepCost?(x: number, y: number): number;
}

const ZERO: Tile = { x: 0, y: 0 };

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

  const { x: x0, y: y0 } = grid.origin ?? ZERO;
  const key = (x: number, y: number): number => (y - y0) * grid.w + (x - x0);
  const h = (x: number, y: number): number => Math.abs(x - to.x) + Math.abs(y - to.y);
  const cost = new Map<number, number>([[key(from.x, from.y), 0]]);
  const prev = new Map<number, number>();
  const open = new Heap<{ k: number; x: number; y: number; f: number }>((p, q) => p.f - q.f);
  open.push({ k: key(from.x, from.y), x: from.x, y: from.y, f: h(from.x, from.y) });

  while (open.size > 0) {
    const cur = open.pop()!;
    if (cur.x === to.x && cur.y === to.y) return rebuild(prev, cur.k, key(from.x, from.y), grid);
    const base = cost.get(cur.k)!;
    const extra = (x: number, y: number): number => (x === to.x && y === to.y ? 0 : (grid.stepCost?.(x, y) ?? 0));
    const steps = DIRS.map((d) => ({ x: cur.x + d.x, y: cur.y + d.y, g: base + 1 + extra(cur.x + d.x, cur.y + d.y) }));
    const hops = (grid.links?.(cur.x, cur.y) ?? []).map((t) => ({ x: t.x, y: t.y, g: base + (grid.linkCost ?? 1) }));
    for (const { x: nx, y: ny, g } of [...steps, ...hops]) {
      if (nx < x0 || ny < y0 || nx >= x0 + grid.w || ny >= y0 + grid.h || grid.blocked(nx, ny)) continue;
      const nk = key(nx, ny);
      if (g >= (cost.get(nk) ?? Infinity)) continue;
      cost.set(nk, g);
      prev.set(nk, cur.k);
      open.push({ k: nk, x: nx, y: ny, f: g + (grid.links ? 0 : h(nx, ny)) });
    }
  }
  return null;
}

function rebuild(prev: ReadonlyMap<number, number>, end: number, start: number, { w, origin = ZERO }: Grid): Tile[] {
  const out: Tile[] = [];
  for (let k: number | undefined = end; k !== undefined && k !== start; k = prev.get(k)) {
    out.push({ x: (k % w) + origin.x, y: Math.floor(k / w) + origin.y });
  }
  return out.reverse();
}

/** Binary min-heap. */
class Heap<T> {
  private items: T[] = [];
  constructor(private readonly less: (a: T, b: T) => number) {}

  get size(): number {
    return this.items.length;
  }

  push(item: T): void {
    const a = this.items;
    a.push(item);
    for (let i = a.length - 1; i > 0; ) {
      const parent = (i - 1) >> 1;
      if (this.less(a[i]!, a[parent]!) >= 0) break;
      [a[i], a[parent]] = [a[parent]!, a[i]!];
      i = parent;
    }
  }

  pop(): T | undefined {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length === 0 || last === undefined) return top;
    a[0] = last;
    for (let i = 0; ; ) {
      const l = i * 2 + 1;
      const r = l + 1;
      let m = i;
      if (l < a.length && this.less(a[l]!, a[m]!) < 0) m = l;
      if (r < a.length && this.less(a[r]!, a[m]!) < 0) m = r;
      if (m === i) break;
      [a[i], a[m]] = [a[m]!, a[i]!];
      i = m;
    }
    return top;
  }
}
