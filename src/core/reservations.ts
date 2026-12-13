import type { Dir, Slot } from './office';
import type { Tile } from './path';

/**
 * Who stands where. Each station has a few working slots; when they are all
 * taken, newcomers wait in line on free tiles nearby (first come, first
 * served) instead of standing on top of someone.
 */

export interface Claim {
  readonly slot: Slot;
  /** True when this is a place in the line, not a working slot. */
  readonly waiting: boolean;
}

const MAX_LINE_DISTANCE = 4;
const STEPS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const key = (t: Tile): string => `${t.x},${t.y}`;

export class Reservations {
  private working = new Map<string, string>();
  private waiting = new Map<string, string>();
  /** Arrival order per station, for fair queueing. */
  private lines = new Map<string, string[]>();

  constructor(
    private readonly slots: Readonly<Record<string, readonly Slot[]>>,
    private readonly blocked: (x: number, y: number) => boolean,
    /** Tiles nobody waits on, though they can be walked: doorways and the street door. */
    private readonly noLine: (x: number, y: number) => boolean = () => false,
  ) {}

  /** A working slot or a place in line; null when the station has no slots at all (its furniture is gone). */
  claim(station: string, who: string): Claim | null {
    this.release(who);
    const free = this.freeSlot(station);
    if (free) {
      this.working.set(key(free), who);
      return { slot: free, waiting: false };
    }
    const spot = this.lineSpot(station);
    if (!spot) return null;
    this.waiting.set(key(spot), who);
    this.lines.set(station, [...(this.lines.get(station) ?? []), who]);
    return { slot: spot, waiting: true };
  }

  /** Move `who` from the line to a working slot, if one is free and it is their turn. */
  upgrade(station: string, who: string): Slot | null {
    const line = this.lines.get(station) ?? [];
    if (line[0] !== who) return null;
    const free = this.freeSlot(station);
    if (!free) return null;
    this.release(who);
    this.working.set(key(free), who);
    return free;
  }

  release(who: string): void {
    for (const [k, v] of this.working) if (v === who) this.working.delete(k);
    for (const [k, v] of this.waiting) if (v === who) this.waiting.delete(k);
    for (const [station, line] of this.lines) {
      if (line.includes(who)) this.lines.set(station, line.filter((w) => w !== who));
    }
  }

  /** Is there a working slot free at this station right now (nobody would have to queue)? */
  hasFree(station: string): boolean {
    return this.freeSlot(station) !== undefined && (this.lines.get(station)?.length ?? 0) === 0;
  }

  /** How many a newcomer would have ahead of them at this station: 0 when a place is free. */
  ahead(station: string): number {
    return this.hasFree(station) ? 0 : 1 + (this.lines.get(station)?.length ?? 0);
  }

  /** How many are working (not waiting) at this station, leaving out `except`. */
  inUse(station: string, except?: string): number {
    const own = new Set((this.slots[station] ?? []).map(key));
    return [...this.working].filter(([k, who]) => own.has(k) && who !== except).length;
  }

  isTaken(tile: Tile, by: string): boolean {
    const k = key(tile);
    const owner = this.working.get(k) ?? this.waiting.get(k);
    return owner !== undefined && owner !== by;
  }

  private freeSlot(station: string): Slot | undefined {
    return (this.slots[station] ?? []).find((s) => !this.working.has(key(s)) && !this.waiting.has(key(s)));
  }

  /** Nearest free walkable tile around the station, facing it: a place to wait. */
  private lineSpot(station: string): Slot | null {
    const own = this.slots[station] ?? [];
    const first = own[0];
    if (!first) return null;
    const seen = new Set(own.map(key));
    let frontier: Tile[] = [...own];
    for (let dist = 1; dist <= MAX_LINE_DISTANCE; dist++) {
      const next: Tile[] = [];
      for (const t of frontier) {
        for (const [dx, dy] of STEPS) {
          const n = { x: t.x + dx, y: t.y + dy };
          const k = key(n);
          if (seen.has(k) || this.blocked(n.x, n.y)) continue;
          seen.add(k);
          next.push(n);
          if (!this.working.has(k) && !this.waiting.has(k) && !this.noLine(n.x, n.y)) return { ...n, face: faceToward(n, first) };
        }
      }
      frontier = next;
    }
    return first;
  }
}

function faceToward(from: Tile, to: Tile): Dir {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}
