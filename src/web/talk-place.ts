/**
 * Where the boss's talk box goes on the page (boss-talk.ts): beside the agent, on the side away
 * from the boss, so the agent, the boss and the boss's prompt all stay in view; the other side,
 * above or below when that side has no room. Always kept inside the visible area, with a tail
 * pointing back at the agent. Pure: page (CSS) pixels in, a position out.
 */

export interface Pt {
  readonly x: number;
  readonly y: number;
}

export interface Area {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export type Side = 'left' | 'right' | 'above' | 'below';

export interface TalkPlacement {
  readonly left: number;
  readonly top: number;
  readonly side: Side;
  /** Where the tail sits along the edge facing the agent: px from the box's top (left, right) or left (above, below). */
  readonly tail: number;
}

/** Space between the agent's head and the box (the tail spans it). */
const GAP = 18;
/** The tail keeps this far from the box's corners. */
const TAIL_INSET = 10;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(v, Math.max(lo, hi)));

function room(side: Side, head: Pt, a: Area): number {
  if (side === 'left') return head.x - GAP - a.left;
  if (side === 'right') return a.right - head.x - GAP;
  return side === 'above' ? head.y - GAP - a.top : a.bottom - head.y - GAP;
}

const need = (side: Side, size: { w: number; h: number }): number => (side === 'left' || side === 'right' ? size.w : size.h);

/** The first side with room for the box, best first; else the one with the most room for its size. */
function pickSide(head: Pt, boss: Pt | null, size: { w: number; h: number }, a: Area): Side {
  const away: Side = boss && boss.x > head.x ? 'left' : 'right';
  const order: Side[] = [away, away === 'left' ? 'right' : 'left', 'above', 'below'];
  const fits = order.find((s) => room(s, head, a) >= need(s, size));
  if (fits) return fits;
  return order.reduce((best, s) => (room(s, head, a) / need(s, size) > room(best, head, a) / need(best, size) ? s : best));
}

export function placeTalkBox(head: Pt, boss: Pt | null, size: { readonly w: number; readonly h: number }, a: Area): TalkPlacement {
  const side = pickSide(head, boss, size, a);
  const across = side === 'left' || side === 'right';
  const rawLeft = side === 'right' ? head.x + GAP : side === 'left' ? head.x - GAP - size.w : head.x - size.w / 2;
  const rawTop = side === 'below' ? head.y + GAP : side === 'above' ? head.y - GAP - size.h : head.y - size.h / 2;
  const left = Math.round(clamp(rawLeft, a.left, a.right - size.w));
  const top = Math.round(clamp(rawTop, a.top, a.bottom - size.h));
  const tail = across ? clamp(head.y - top, TAIL_INSET, size.h - TAIL_INSET) : clamp(head.x - left, TAIL_INSET, size.w - TAIL_INSET);
  return { left, top, side, tail: Math.round(tail) };
}
