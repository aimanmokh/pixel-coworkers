/**
 * Where speech bubbles go on screen (docs/JUDGE-REVIEW.md B3): in priority order, each tries
 * spots near its speaker's head (straight above, nudged left or right, then lifted over whatever
 * is in the way) and takes the first that stays inside the view and overlaps nothing. Only `cap`
 * ordinary bubbles are shown at once; required ones ("needs you") always are. Pure: screen boxes in,
 * screen boxes out.
 */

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
}

export interface Placement extends Box {
  readonly id: string;
  /** Moved off its natural spot: draw a leader line to the head instead of a tail. */
  readonly lifted: boolean;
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
}

export interface ViewBox {
  readonly width: number;
  readonly height: number;
  readonly margin: number;
}

const LIFTS = 6;

const overlaps = (a: Box, b: Box, gap: number): boolean => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

function clampX(x: number, w: number, v: ViewBox): number {
  return Math.round(Math.min(Math.max(x, v.margin), v.width - v.margin - w));
}

/** Candidate spots, best first: above the head, nudged sideways, then stepped up. */
function candidates(r: BubbleRequest, v: ViewBox, o: LayoutOptions): Box[] {
  const baseY = r.anchorY - o.tail - r.h;
  const xs = [r.anchorX - r.w / 2, r.anchorX - r.w + 12, r.anchorX - 12].map((x) => clampX(x, r.w, v));
  const out: Box[] = [];
  for (let lift = 0; lift <= LIFTS; lift++) {
    const y = Math.round(baseY - lift * (r.h / 2 + o.gap));
    for (const x of xs) out.push({ x, y, w: r.w, h: r.h });
  }
  return out.filter((b) => b.y >= v.margin && b.y + b.h <= v.height - v.margin);
}

/** Below the head, for someone standing at the very top of the view. */
function fallback(r: BubbleRequest, v: ViewBox): Box {
  const y = Math.min(Math.max(r.anchorY + 36, v.margin), v.height - v.margin - r.h);
  return { x: clampX(r.anchorX - r.w / 2, r.w, v), y: Math.round(y), w: r.w, h: r.h };
}

export function layoutBubbles(requests: readonly BubbleRequest[], view: ViewBox, o: LayoutOptions): { placed: Placement[]; collapsed: string[] } {
  const order = [...requests].sort((a, b) => a.priority - b.priority);
  const taken: Box[] = [...(o.obstacles ?? [])];
  const placed: Placement[] = [];
  const collapsed: string[] = [];
  const soft = o.soft ?? [];
  const perGroup = new Map<string, number>();
  let ordinary = 0;
  for (const r of order) {
    const groupFull = r.group !== undefined && o.perGroup !== undefined && (perGroup.get(r.group) ?? 0) >= o.perGroup;
    if (!r.required && (ordinary >= o.cap || groupFull)) {
      collapsed.push(r.id);
      continue;
    }
    const all = candidates(r, view, o);
    const natural = all[0];
    const free = all.filter((b) => !taken.some((t) => overlaps(b, t, o.gap)));
    const spot = free.find((b) => !soft.some((t) => overlaps(b, t, 0))) ?? free[0] ?? (r.required ? fallback(r, view) : null);
    if (!spot) {
      collapsed.push(r.id);
      continue;
    }
    taken.push(spot);
    placed.push({ ...spot, id: r.id, lifted: !natural || spot.y !== natural.y || Math.abs(spot.x + spot.w / 2 - r.anchorX) > spot.w / 2 });
    if (!r.required) {
      ordinary += 1;
      if (r.group !== undefined) perGroup.set(r.group, (perGroup.get(r.group) ?? 0) + 1);
    }
  }
  return { placed, collapsed };
}
