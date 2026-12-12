import { at, Canvas, type Pt, type Stamp } from './kit';

/**
 * Posable arm: a 2 px thick polyline (shoulder -> elbow -> wrist) with the sleeve keys `T t` on the
 * upper arm, the forearm keys `Y Z` below the elbow and a 2x2 hand `S S / S s`, outlined in `O`
 * (4-neighbour, so corners stay soft). Points are the top-left pixel of the 2 px cross-section:
 * steep segments are 2 px wide (light left, shade right), shallow ones 2 px tall (light top).
 *
 * Every pose arm in the library is built with this, so the limb keys are always the same and the
 * outfit recolour (Y Z = skin / sleeve, blazer T t -> J j) works on every frame.
 */
export interface ArmSpec {
  /** shoulder, elbow, wrist (more points = more segments; segments after the first are forearm). */
  readonly pts: readonly Pt[];
  /** Hand top-left (2x2). Default: the wrist point. `null` = no hand (hidden). */
  readonly hand?: Pt | null;
  /** Extra pixels drawn after the hand, before the outline (fingers, a thumb): [x, y, key]. */
  readonly extra?: ReadonlyArray<readonly [number, number, string]>;
  /** Pixels that must not get an outline (where the arm joins the shoulder). */
  readonly open?: readonly Pt[];
  /** Number of leading segments that are sleeve (T t). Default 1. */
  readonly sleeve?: number;
  /** Long sleeve all the way (e.g. hoodie cuff) is handled by recolour; this is only art. */
  readonly noOutline?: boolean;
}

function segment(c: Canvas, a: Pt, b: Pt, light: string, shade: string): void {
  const [x0, y0] = a;
  const [x1, y1] = b;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  const steep = Math.abs(dy) >= Math.abs(dx);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + (dx * i) / (steps || 1));
    const y = Math.round(y0 + (dy * i) / (steps || 1));
    if (steep) {
      c.set(x, y, light).set(x + 1, y, shade);
    } else {
      c.set(x, y, light).set(x, y + 1, shade);
    }
  }
}

export function arm(spec: ArmSpec): Stamp {
  const c = new Canvas();
  const sleeves = spec.sleeve ?? 1;
  for (let i = 0; i + 1 < spec.pts.length; i++) {
    const [l, s] = i < sleeves ? ['T', 't'] : ['Y', 'Z'];
    segment(c, spec.pts[i]!, spec.pts[i + 1]!, l, s);
  }
  const hand = spec.hand === undefined ? spec.pts[spec.pts.length - 1] : spec.hand;
  if (hand) {
    const [hx, hy] = hand;
    c.set(hx, hy, 'S').set(hx + 1, hy, 'S').set(hx, hy + 1, 'S').set(hx + 1, hy + 1, 's');
  }
  for (const [x, y, k] of spec.extra ?? []) c.set(x, y, k);
  if (!spec.noOutline) outline(c, spec.open ?? []);
  return at(c.rows(), 0, 0);
}

/** 4-neighbour outline around every filled pixel. */
export function outline(c: Canvas, open: readonly Pt[] = []): void {
  const filled: Array<[number, number]> = [];
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (c.get(x, y) !== '.') filled.push([x, y]);
  const isOpen = (x: number, y: number): boolean => open.some(([ox, oy]) => ox === x && oy === y);
  for (const [x, y] of filled)
    for (const [nx, ny] of [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ] as const)
      if (c.get(nx, ny) === '.' && !isOpen(nx, ny)) c.set(nx, ny, 'O');
}

/** Outline an arbitrary pixel list (props): returns a stamp with the pixels and their outline. */
export function outlined(list: ReadonlyArray<readonly [number, number, string]>, open: readonly Pt[] = []): Stamp {
  const c = new Canvas();
  for (const [x, y, k] of list) c.set(x, y, k);
  outline(c, open);
  return at(c.rows(), 0, 0);
}

/** Rows of a small text block placed at (x, y) as [x, y, key] pixels (for props drawn as text). */
export function block(rows: readonly string[], x: number, y: number): Array<[number, number, string]> {
  const out: Array<[number, number, string]> = [];
  rows.forEach((r, j) => [...r].forEach((ch, i) => ch !== '.' && out.push([x + i, y + j, ch])));
  return out;
}
