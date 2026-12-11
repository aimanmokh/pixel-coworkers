/**
 * Keeps speech bubbles from piling on top of each other. Bubbles are placed in
 * priority order; one that would overlap is lifted above whatever it hits, and
 * optional ones are dropped for the frame when there is no room at all.
 */

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const MAX_LIFTS = 8;

const overlaps = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export class BubbleLayout {
  private placed: Box[] = [];

  constructor(private readonly gap: number) {}

  /** Returns where the box ended up, or null if an optional box found no room above `minY`. */
  place(box: Box, minY: number, required: boolean): { x: number; y: number } | null {
    let y = box.y;
    for (let i = 0; i <= MAX_LIFTS; i++) {
      const candidate = { ...box, y };
      const hit = this.placed.find((p) => overlaps(p, candidate));
      if (!hit) {
        this.placed.push(candidate);
        return { x: box.x, y };
      }
      y = hit.y - box.h - this.gap;
      if (y < minY) break;
    }
    if (!required) return null;
    this.placed.push(box);
    return { x: box.x, y: box.y };
  }
}
