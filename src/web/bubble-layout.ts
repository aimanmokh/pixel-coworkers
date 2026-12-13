/**
 * Where speech bubbles go on screen (docs/JUDGE-REVIEW.md B3): in priority order, each tries
 * spots near its speaker's head (straight above, nudged left or right, then lifted over whatever
 * is in the way) and takes the first that stays inside the view, overlaps nothing and stays within
 * reach of the head (a bubble farther off reads as nobody's, so it shrinks to a chip). Only `cap`
 * ordinary bubbles are shown at once; required ones ("needs you") always are. Pure: screen boxes in,
 * screen boxes out.
 */

export interface Size {
  readonly w: number;
  readonly h: number;
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface BubbleRequest {
  readonly id: string;
  /** Top of the speaker's head on screen. */
  readonly anchorX: number;
  readonly anchorY: number;
  readonly w: number;
  readonly h: number;
  /** Lower goes first. */
  readonly priority: number;
  readonly required: boolean;
  /** The speaker's room: at most `perGroup` ordinary bubbles show per room. */
  readonly group?: string;
  /** Smaller sizes to fall back to, in order, when the full bubble finds no room (a scrolling window onto its text). */
  readonly fallbacks?: readonly Size[];
  /** When the bubble started: among equal priorities the newest goes first. */
  readonly since?: number;
}

export interface Placement extends Box {
  readonly id: string;
  /** Moved off its natural spot: draw a leader line to the head instead of a tail. */
  readonly lifted: boolean;
  /** Placed at a fallback size: 0 is the full size, n is `fallbacks[n - 1]`. */
  readonly variant: number;
}

export interface LayoutOptions {
  readonly cap: number;
  readonly gap: number;
  /** Room between the head and the bubble for its tail. */
  readonly tail: number;
  readonly obstacles?: readonly Box[];
  /** Boxes better left uncovered (other people's heads): avoided when a spot allows, never a reason to drop a bubble. */
  readonly soft?: readonly Box[];
  /** Ordinary bubbles allowed per `group` (room); unlimited when absent. */
  readonly perGroup?: number;
  /** Also try spots fully left and right of the head (with a leader line) when the column above is full. */
  readonly wide?: boolean;
  /**
   * The farthest a bubble may sit from its speaker's head (from the head point to the nearest edge
   * of the bubble): past it a bubble reads as nobody's, so it shrinks to a chip instead. Unlimited when absent.
   */
  readonly reach?: number;
}

export interface ViewBox {
  readonly width: number;
  readonly height: number;
  readonly margin: number;
}

const LIFTS = 6;
/** Wide layouts climb further before they shrink or give up. */
const WIDE_LIFTS = 10;
/** Columns beside the one over the head, in bubble widths, nearest first (wide layouts). */
const BESIDE = [-1, 1, -2, 2] as const;

const overlaps = (a: Box, b: Box, gap: number): boolean => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

function clampX(x: number, w: number, v: ViewBox): number {
  return Math.round(Math.min(Math.max(x, v.margin), v.width - v.margin - w));
}

/** How far the box is from the point (x, y): 0 when the point is inside it. */
export function gapToBox(x: number, y: number, b: Box): number {
  const dx = Math.max(b.x - x, 0, x - (b.x + b.w));
  const dy = Math.max(b.y - y, 0, y - (b.y + b.h));
  return Math.hypot(dx, dy);
}

/** Within reach of its speaker's head (always, without a reach). */
export function withinReach(r: { readonly anchorX: number; readonly anchorY: number }, b: Box, reach: number | undefined): boolean {
  return reach === undefined || gapToBox(r.anchorX, r.anchorY, b) <= reach;
}

/** With a reach, a speaker off the view gets no bubble: one held at the edge would point at nobody. */
export function heard(r: { readonly anchorX: number; readonly anchorY: number }, v: ViewBox, reach: number | undefined): boolean {
  return reach === undefined || (r.anchorX >= 0 && r.anchorX <= v.width && r.anchorY >= 0 && r.anchorY <= v.height);
}

/** Candidate spots, best first: above the head, nudged sideways, then stepped up; wide layouts also beside it. */
function candidates(r: BubbleRequest, size: Size, v: ViewBox, o: LayoutOptions): Box[] {
  if (!heard(r, v, o.reach)) return [];
  const { w, h } = size;
  const baseY = r.anchorY - o.tail - h;
  const ys: number[] = [];
  for (let lift = 0; lift <= (o.wide ? WIDE_LIFTS : LIFTS); lift++) ys.push(Math.round(baseY - lift * (h / 2 + o.gap)));
  // Wide layouts also try level with the head and pinned to the top of the view (for a tall bubble).
  if (o.wide) ys.push(Math.round(r.anchorY - h / 2), v.margin);
  const near = [r.anchorX - w / 2, r.anchorX - w + 12, r.anchorX - 12];
  const beside = BESIDE.map((k) => r.anchorX - w / 2 + k * (w + o.gap));
  const xs = [...new Set((o.wide ? [...near, ...beside] : near).map((x) => clampX(x, w, v)))];
  const out: Box[] = [];
  for (const y of ys) for (const x of xs) out.push({ x, y, w, h });
  return out.filter((b) => b.y >= v.margin && b.y + b.h <= v.height - v.margin && withinReach(r, b, o.reach));
}

/** The smallest box around every candidate (plus the gap), to drop far-off boxes before testing each spot. */
function reach(all: readonly Box[], gap: number): Box {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const b of all) [x0, y0, x1, y1] = [Math.min(x0, b.x), Math.min(y0, b.y), Math.max(x1, b.x + b.w), Math.max(y1, b.y + b.h)];
  return { x: x0 - gap, y: y0 - gap, w: x1 - x0 + 2 * gap, h: y1 - y0 + 2 * gap };
}

/** The first free spot of a size, keeping off soft boxes when it can; null when every spot is taken. Stops at the first clean one. */
function findSpot(all: readonly Box[], taken: readonly Box[], soft: readonly Box[], gap: number): Box | null {
  if (all.length === 0) return null;
  const area = reach(all, gap);
  const near = taken.filter((t) => overlaps(area, t, 0));
  const nearSoft = soft.filter((t) => overlaps(area, t, 0));
  let firstFree: Box | null = null;
  for (const b of all) {
    if (near.some((t) => overlaps(b, t, gap))) continue;
    if (!nearSoft.some((t) => overlaps(b, t, 0))) return b;
    firstFree ??= b;
  }
  return firstFree;
}

/** Full size first, then each fallback size: the spot, which size it is, and that size's natural (unlifted) spot. */
function spotFor(r: BubbleRequest, v: ViewBox, o: LayoutOptions, taken: readonly Box[]): { spot: Box; variant: number; natural: Box | undefined } | null {
  const sizes: readonly Size[] = [r, ...(r.fallbacks ?? [])];
  for (const [variant, size] of sizes.entries()) {
    const all = candidates(r, size, v, o);
    const spot = findSpot(all, taken, o.soft ?? [], o.gap);
    if (spot) return { spot, variant, natural: all[0] };
  }
  return null;
}

const byPriority = (a: BubbleRequest, b: BubbleRequest): number => a.priority - b.priority || (b.since ?? 0) - (a.since ?? 0);

/** Below the head, for someone standing at the very top of the view: at the smallest size it has. */
function fallback(r: BubbleRequest, v: ViewBox): { spot: Box; variant: number } {
  const variant = r.fallbacks?.length ?? 0;
  const { w, h } = variant > 0 ? r.fallbacks![variant - 1]! : r;
  const y = Math.min(Math.max(r.anchorY + 36, v.margin), v.height - v.margin - h);
  return { spot: { x: clampX(r.anchorX - w / 2, w, v), y: Math.round(y), w, h }, variant };
}

export function layoutBubbles(requests: readonly BubbleRequest[], view: ViewBox, o: LayoutOptions): { placed: Placement[]; collapsed: string[] } {
  const order = [...requests].sort(byPriority);
  const taken: Box[] = [...(o.obstacles ?? [])];
  const placed: Placement[] = [];
  const collapsed: string[] = [];
  const perGroup = new Map<string, number>();
  let ordinary = 0;
  for (const r of order) {
    const groupFull = r.group !== undefined && o.perGroup !== undefined && (perGroup.get(r.group) ?? 0) >= o.perGroup;
    if (!r.required && (ordinary >= o.cap || groupFull)) {
      collapsed.push(r.id);
      continue;
    }
    const found = spotFor(r, view, o, taken) ?? (r.required ? { ...fallback(r, view), natural: undefined } : null);
    if (!found) {
      collapsed.push(r.id);
      continue;
    }
    const { spot, variant, natural } = found;
    taken.push(spot);
    placed.push({ ...spot, id: r.id, variant, lifted: !natural || spot.y !== natural.y || Math.abs(spot.x + spot.w / 2 - r.anchorX) > spot.w / 2 });
    if (!r.required) {
      ordinary += 1;
      if (r.group !== undefined) perGroup.set(r.group, (perGroup.get(r.group) ?? 0) + 1);
    }
  }
  return { placed, collapsed };
}
