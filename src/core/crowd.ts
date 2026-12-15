import type { Tile } from './path';

/**
 * Who stands where, tile by tile, so walkers never pass through each other:
 * each person holds the tile they stand on and claims the next one before
 * stepping into it. Blocked walkers wait, step aside or find another way.
 */

const key = (t: Tile): string => `${t.x},${t.y}`;

export class Crowd {
  private occupied = new Map<string, Set<string>>();
  private claims = new Map<string, string>();
  private at = new Map<string, string>();

  place(id: string, tile: Tile): void {
    this.leaveTile(id);
    this.hold(id, key(tile));
  }

  /** Claim the next tile; false if someone stands on it or is already stepping into it. */
  tryStep(id: string, next: Tile): boolean {
    const k = key(next);
    const others = [...(this.occupied.get(k) ?? [])].some((o) => o !== id);
    const claimant = this.claims.get(k);
    if (others || (claimant !== undefined && claimant !== id)) return false;
    this.dropClaim(id);
    this.claims.set(k, id);
    return true;
  }

  arrive(id: string, tile: Tile): void {
    this.dropClaim(id);
    this.leaveTile(id);
    this.hold(id, key(tile));
  }

  /** Last resort when hopelessly stuck: share the tile rather than freeze forever. */
  force(id: string, tile: Tile): void {
    this.dropClaim(id);
    this.leaveTile(id);
    this.hold(id, key(tile));
  }

  /** Not stepping into the tile claimed after all. */
  unclaim(id: string): void {
    this.dropClaim(id);
  }

  release(id: string): void {
    this.dropClaim(id);
    this.leaveTile(id);
  }

  isOccupied(tile: Tile, by: string): boolean {
    const k = key(tile);
    const claimant = this.claims.get(k);
    return [...(this.occupied.get(k) ?? [])].some((o) => o !== by) || (claimant !== undefined && claimant !== by);
  }

  blockerAt(tile: Tile, by: string): string | null {
    const k = key(tile);
    const stander = [...(this.occupied.get(k) ?? [])].find((o) => o !== by);
    if (stander) return stander;
    const claimant = this.claims.get(k);
    return claimant !== undefined && claimant !== by ? claimant : null;
  }

  private hold(id: string, k: string): void {
    const set = this.occupied.get(k) ?? new Set<string>();
    set.add(id);
    this.occupied.set(k, set);
    this.at.set(id, k);
  }

  private leaveTile(id: string): void {
    const k = this.at.get(id);
    if (k === undefined) return;
    const set = this.occupied.get(k);
    set?.delete(id);
    if (set && set.size === 0) this.occupied.delete(k);
    this.at.delete(id);
  }

  private dropClaim(id: string): void {
    for (const [k, v] of this.claims) if (v === id) this.claims.delete(k);
  }
}
