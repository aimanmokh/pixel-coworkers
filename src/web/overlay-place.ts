import type { Furniture, FurnitureKind } from '../core/office';
import type { Box, ViewBox } from './bubble-layout';

/**
 * Where the smaller overlay pieces go (audit PPL-05/06/07/10, ENG-15, BACK-04): pure geometry on
 * screen boxes, so the diff stamps, the terminal pop-up, the "+N" chip and the name tags each get a
 * spot of their own instead of landing on monitors, rooms or each other.
 */

const hits = (a: Box, list: readonly Box[]): boolean => list.some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);

const inView = (b: Box, v: ViewBox): boolean => b.x >= v.margin && b.y >= v.margin && b.x + b.w <= v.width - v.margin && b.y + b.h <= v.height - v.margin;

/** Things lying flat on the floor: a tag may sit over them. */
const FLAT: ReadonlySet<FurnitureKind> = new Set(['rug', 'mat', 'podGlass', 'whiteboard', 'pergola']);

/** Low pieces (a desk top is 12 px up): they reach a tag only from a step or two in front. */
const LOW: ReadonlySet<FurnitureKind> = new Set(['desk', 'deskBack', 'table', 'bench', 'sofa', 'beanbag', 'bossDesk', 'archive', 'mail', 'terminal', 'kiosk', 'printer']);

/**
 * Is the floor just in front of someone's feet on screen taken by a standing piece? Then a tag
 * under their feet would lie on it (the desk in front of someone behind it, a cabinet). Pieces one
 * or two steps in front (+x, +y) count; tall ones three steps out too, since they rise further.
 */
export function coveredBelow(furniture: readonly Furniture[], x: number, y: number): boolean {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  const near: readonly (readonly [number, number])[] = [[tx + 1, ty], [tx, ty + 1], [tx + 1, ty + 1]];
  const far: readonly (readonly [number, number])[] = [[tx + 2, ty + 1], [tx + 1, ty + 2], [tx + 2, ty], [tx, ty + 2]];
  const on = (f: Furniture, [fx, fy]: readonly [number, number]): boolean => fx >= f.rect.x && fx < f.rect.x + f.rect.w && fy >= f.rect.y && fy < f.rect.y + f.rect.h;
  return furniture.some((f) => !FLAT.has(f.kind) && (near.some((t) => on(f, t)) || (!LOW.has(f.kind) && far.some((t) => on(f, t)))));
}

/** Steps a stamp may climb, and how far it may slide sideways, looking for its own spot. */
const STAMP_LIFTS = 5;

/**
 * The box a rising diff stamp ("+12 −3") takes: its size plus the height it rises through, centred
 * over the anchor (the desk) and stepped up or sideways off `hard` boxes (tags, cards, bubbles,
 * heads), keeping off `soft` ones (monitors) when it can. Null when it can find no spot: better no
 * stamp than one over a name.
 */
export function placeStamp(anchor: readonly [number, number], size: { readonly w: number; readonly h: number }, rise: number, hard: readonly Box[], soft: readonly Box[], view: ViewBox): Box | null {
  const h = size.h + rise;
  const spots: Box[] = [];
  for (let lift = 0; lift <= STAMP_LIFTS; lift++) {
    const y = Math.round(anchor[1] - h - lift * Math.ceil(size.h * 0.8));
    for (const dx of [0, -0.75, 0.75]) spots.push({ x: Math.round(anchor[0] - size.w / 2 + dx * size.w), y, w: size.w, h });
  }
  const free = spots.filter((b) => inView(b, view) && !hits(b, hard));
  return free.find((b) => !hits(b, soft)) ?? free[0] ?? null;
}

/** How far out from its source the terminal pop-up looks for open ground, in its own sizes. */
const TERM_RINGS = 4;

/** Does any of a box's points (a 5 x 5 grid over it) lie over the building? */
function overBuilding(b: Box, building: (x: number, y: number) => boolean): boolean {
  for (let i = 0; i <= 4; i++) {
    for (let j = 0; j <= 4; j++) if (building(b.x + (b.w * i) / 4, b.y + (b.h * j) / 4)) return true;
  }
  return false;
}

/** Candidate boxes round the anchor, nearest first: left, right, above, below, ring by ring. */
function termSpots(anchor: readonly [number, number], size: { readonly w: number; readonly h: number }): Box[] {
  const [ax, ay] = anchor;
  const out: Box[] = [];
  for (let ring = 1; ring <= TERM_RINGS; ring++) {
    const dx = ring * (size.w / 2 + 24);
    const dy = ring * (size.h / 2 + 24);
    for (const [cx, cy] of [[-dx, -dy], [dx, -dy], [0, -dy - size.h / 2], [-dx, 0], [dx, 0], [-dx, dy], [dx, dy], [0, dy + size.h / 2]] as const) {
      out.push({ x: Math.round(ax + cx - size.w / 2), y: Math.round(ay + cy - size.h / 2), w: size.w, h: size.h });
    }
  }
  return out;
}

/**
 * Where the terminal pop-up goes: the nearest spot round its source that lies over open sky or lawn
 * (not over the building), inside the view and off the other overlay boxes; failing that, the
 * nearest one in view, clamped. Its tail runs back to the source.
 */
export function placeTermCard(anchor: readonly [number, number], size: { readonly w: number; readonly h: number }, view: ViewBox, building: (x: number, y: number) => boolean, taken: readonly Box[]): Box {
  const spots = termSpots(anchor, size).filter((b) => inView(b, view) && !hits(b, taken));
  const open = spots.find((b) => !overBuilding(b, building));
  if (open) return open;
  const x = Math.min(Math.max(anchor[0] - size.w - 24, view.margin), view.width - view.margin - size.w);
  const y = Math.min(Math.max(anchor[1] - size.h - 24, view.margin), view.height - view.margin - size.h);
  return spots[0] ?? { x: Math.round(x), y: Math.round(y), w: size.w, h: size.h };
}

/**
 * How much of a typed-out bubble to size for (PPL-06): the rows started so far, and per row the
 * characters to make room for, rounded up to `step` so the box grows in a few even steps rather than
 * every letter. Rows already typed keep their full length.
 */
export function typedExtent(lines: readonly string[], shown: number, step: number): { rows: number; chars: number[] } {
  const chars: number[] = [];
  let left = Math.max(0, shown);
  for (const [i, line] of lines.entries()) {
    if (i > 0 && left <= 0) break;
    const typed = Math.min(line.length, left);
    chars.push(typed >= line.length ? line.length : Math.min(line.length, Math.max(step, Math.ceil(typed / step) * step)));
    left -= line.length;
  }
  return { rows: Math.max(1, chars.length), chars };
}

/**
 * A bubble's layout size with its "+N" chip counted in (PPL-05): the chip sits on top of the
 * bubble's top-right corner, sharing only its `border`, and `overhang` px past its right edge, so it
 * never covers the text. `top` is where the bubble itself starts inside the box.
 */
export function withChipRoom(size: { readonly w: number; readonly h: number }, chip: { readonly w: number; readonly h: number } | null, overhang: number, border = 0): { w: number; h: number; top: number } {
  if (!chip) return { w: size.w, h: size.h, top: 0 };
  const top = Math.max(0, Math.ceil(chip.h - border));
  return { w: size.w + overhang, h: size.h + top, top };
}

/** Where the "+N" chip goes: above the bubble's top-right corner, overlapping only its frame. */
export function chipBox(bubble: { readonly x: number; readonly y: number; readonly w: number }, chip: { readonly w: number; readonly h: number }, overhang: number, border = 0): { x: number; y: number; w: number; h: number } {
  return { x: bubble.x + bubble.w + overhang - chip.w, y: bubble.y + border - chip.h, w: chip.w, h: chip.h };
}

type Pt = readonly [number, number];

/** Is p inside the convex quad (corners in order, either winding)? */
function inQuad(q: readonly Pt[], [x, y]: Pt): boolean {
  let sign = 0;
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i]!;
    const [bx, by] = q[(i + 1) % q.length]!;
    const cross = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (cross === 0) continue;
    if (sign === 0) sign = Math.sign(cross);
    else if (Math.sign(cross) !== sign) return false;
  }
  return true;
}

/**
 * A test for "this screen point is over the building": the footprint's quads on screen, swept up by
 * the wall height (`rise` screen px), so a point over a wall counts as well as one over the floor.
 */
export function buildingHitTest(quads: readonly (readonly Pt[])[], rise: number): (x: number, y: number) => boolean {
  const steps = Math.max(1, Math.ceil(rise / 8));
  return (x, y) => quads.some((q) => {
    for (let i = 0; i <= steps; i++) if (inQuad(q, [x, y + (rise * i) / steps])) return true;
    return false;
  });
}

/** Page rectangles (the camera badge, the minimised drawer) as boxes on the canvas, which may be drawn at a different pixel density. */
export function toCanvasBoxes(rects: readonly { left: number; top: number; width: number; height: number }[], canvas: { left: number; top: number; width: number }, canvasWidth: number): Box[] {
  const k = canvas.width > 0 ? canvasWidth / canvas.width : 1;
  return rects
    .filter((r) => r.width > 0 && r.height > 0)
    .map((r) => ({ x: Math.round((r.left - canvas.left) * k), y: Math.round((r.top - canvas.top) * k), w: Math.ceil(r.width * k), h: Math.ceil(r.height * k) }));
}
