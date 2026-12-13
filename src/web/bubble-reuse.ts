import { heard, layoutBubbles, withinReach, type Box, type BubbleRequest, type LayoutOptions, type Placement, type ViewBox } from './bubble-layout';

/**
 * Keeps the bubble layout cheap with everyone talking: a full layout searches many spots per
 * bubble, so its result is kept and, frame to frame, each bubble just moves with its speaker. A
 * fresh layout runs when the bubbles change (someone starts or stops talking, a bubble grows while
 * typing), every RELAYOUT_MS, or as soon as a moved bubble would overlap another, an obstacle or
 * the edge of the view, or end up out of reach of its speaker. It also keeps bubbles from hopping
 * about between frames.
 */

export const RELAYOUT_MS = 250;

type Result = { placed: Placement[]; collapsed: string[] };

interface Kept {
  readonly key: string;
  readonly at: number;
  readonly result: Result;
  readonly anchors: ReadonlyMap<string, readonly [number, number]>;
}

/** What a layout depends on besides where people stand: who talks, at what sizes, and how much is allowed. */
function keyOf(requests: readonly BubbleRequest[], o: LayoutOptions): string {
  const sizes = (r: BubbleRequest): string => [r, ...(r.fallbacks ?? [])].map((s) => `${s.w}x${s.h}`).join(',');
  return `${o.cap}|${o.perGroup ?? ''}|${requests.map((r) => `${r.id}:${r.required ? 1 : 0}:${r.priority}:${sizes(r)}`).join(';')}`;
}

const hit = (a: Box, b: Box, gap: number): boolean => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
/** Kept inside the view the way the layout keeps its spots (a bubble pinned to an edge stays there). */
const clamp = (n: number, lo: number, hi: number): number => Math.min(Math.max(Math.round(n), Math.ceil(lo)), Math.floor(hi));
const inside = (b: Box, v: ViewBox): boolean => b.x >= v.margin && b.y >= v.margin && b.x + b.w <= v.width - v.margin && b.y + b.h <= v.height - v.margin;

/** Last frame's spots, each moved with its speaker (held inside the view); null if any would now overlap or not fit. */
function moved(kept: Kept, requests: readonly BubbleRequest[], view: ViewBox, o: LayoutOptions): Placement[] | null {
  const byId = new Map(requests.map((r) => [r.id, r]));
  const placed = kept.result.placed.map((p) => {
    const r = byId.get(p.id)!;
    const [ax, ay] = kept.anchors.get(p.id)!;
    return { ...p, x: clamp(p.x + r.anchorX - ax, view.margin, view.width - view.margin - p.w), y: clamp(p.y + r.anchorY - ay, view.margin, view.height - view.margin - p.h) };
  });
  const obstacles = o.obstacles ?? [];
  // A reused bubble may close the gap a little while it moves (the next fresh layout restores it), never overlap.
  // Nor stay pinned at the edge of the view while its speaker walks off it.
  const near = (p: Placement): boolean => heard(byId.get(p.id)!, view, o.reach) && withinReach(byId.get(p.id)!, p, o.reach);
  const clear = placed.every((p, i) => inside(p, view) && near(p) && !obstacles.some((b) => hit(p, b, 0)) && !placed.some((q, j) => j > i && hit(p, q, 0)));
  return clear ? placed : null;
}

export class BubbleLayoutCache {
  private kept: Kept | null = null;
  /** Whether the last call laid out afresh (for tests and the frame probe). */
  fresh = true;

  layout(requests: readonly BubbleRequest[], view: ViewBox, o: LayoutOptions, now: number): Result {
    const key = keyOf(requests, o);
    const k = this.kept;
    const reused = k && k.key === key && now - k.at <= RELAYOUT_MS ? moved(k, requests, view, o) : null;
    this.fresh = reused === null;
    if (reused) return { placed: reused, collapsed: k!.result.collapsed };
    const result = layoutBubbles(requests, view, o);
    this.kept = { key, at: now, result, anchors: new Map(requests.map((r) => [r.id, [r.anchorX, r.anchorY] as const])) };
    return result;
  }
}
