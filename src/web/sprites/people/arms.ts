/**
 * Arms for the chibi bodies. An arm is drawn like a chunky 2 px limb: shoulder -> elbow -> hand,
 * upper arm in the sleeve colour (T t), forearm in the forearm keys (Y Z: skin for short sleeves,
 * the sleeve colour otherwise), a 2x2 hand (S s), and an ink outline round the lot. Poses only give
 * the elbow and hand as offsets from the shoulder pivot, so every gesture is one line of data.
 *
 * Offsets are written for the SCREEN-LEFT arm (negative dx = away from the body). The screen-right
 * arm is the same pose mirrored about the torso. Light comes from the top-left: the right column of
 * every limb is the shade key.
 */
import { Canvas, GEO, type Build, type Pt, type Stamp } from './kit';

export type Side = 'L' | 'R';

/** Elbow and hand offsets from the shoulder pivot, for the screen-left arm. */
export interface ArmPose {
  readonly elbow: Pt;
  readonly hand: Pt;
  /** Draw the hand open (3 px wide palm) instead of a fist. */
  readonly open?: boolean;
}

const arm = (ex: number, ey: number, hx: number, hy: number, open = false): ArmPose => ({ elbow: [ex, ey], hand: [hx, hy], open });

/** The arm library. Names say what the hand does; seated and standing share them (same shoulders). */
export const ARMS = {
  rest: arm(0, 2, 0, 4),
  // walk swing (near arm 'in' crosses the belly, 'out' swings behind, 'short' is foreshortened)
  in: arm(1, 3, 2, 4),
  out: arm(-1, 2, -2, 3),
  short: arm(0, 2, 0, 3),
  // overhead and outward
  raise: arm(-3, -6, -3, -15, true),
  raise2: arm(-3, -6, -2, -15, true),
  up: arm(-4, -4, -6, -12, true),
  up2: arm(-4, -3, -6, -9, true),
  point: arm(-3, 0, -6, -1),
  point2: arm(-3, 0, -6, -2),
  forward: arm(-2, 2, -5, 2, true),
  forwardHalf: arm(-1, 3, -3, 3, true),
  reachUp: arm(-3, -2, -5, -5),
  reachUp2: arm(-3, -2, -5, -4),
  reachUp3: arm(-3, -1, -6, -3),
  // across the body (near arm in se)
  hold: arm(0, 3, 4, 2),
  holdHigh: arm(0, 3, 4, 1),
  lap: arm(0, 3, 3, 5),
  type: arm(0, 3, 4, 3),
  typeDown: arm(0, 3, 4, 4),
  talk: arm(-2, 3, -4, 1, true),
  talk2: arm(-2, 3, -4, 0, true),
  fold: arm(0, 2, 5, 3),
  // face level (near arm in se, drawn over the face)
  chin: arm(-1, 4, 5, -2),
  phone: arm(-3, 2, -1, -6),
  drinkLow: arm(-1, 4, 4, 1),
  drink: arm(-1, 3, 6, -3),
  facepalm: arm(-1, 3, 5, -6, true),
  eat: arm(-1, 3, 6, -2),
  // far arm reaching to the facing side (se: the screen-right arm)
  typeFar: arm(-1, 3, -3, 3),
  typeFarDown: arm(-1, 3, -3, 4),
  // ne: forearm forward, hidden behind the back; only the elbow shows
  elbow: arm(-1, 3, 1, 2),
  elbowDown: arm(-1, 3, 1, 3),
  elbowUp: arm(-2, 1, 0, -2),
  // paddle swing (far arm)
  swingBack: arm(-2, 1, -5, -1),
  swingMid: arm(-2, 2, -5, 2),
  swingFwd: arm(-1, 3, -2, 5),
} as const satisfies Record<string, ArmPose>;

export type ArmName = keyof typeof ARMS;

/** Shoulder pivot (top of the upper arm) for a side, build and neck point. */
export function shoulder(b: Build, side: Side, [nx, ny]: Pt): Pt {
  const g = GEO[b];
  const dx = nx - 12;
  return side === 'L' ? [g.outL - 2 + dx, ny] : [g.outR + 1 + dx, ny];
}

/** Screen position of an offset for a side (mirrored for R so the 2 px brush stays on the pixel grid). */
export function place(b: Build, side: Side, neck: Pt, [ox, oy]: Pt): Pt {
  const [sx, sy] = shoulder(b, side, neck);
  return side === 'L' ? [sx + ox, sy + oy] : [sx - ox, sy + oy];
}

/** Integer points from a to b (Bresenham). */
function line([x0, y0]: Pt, [x1, y1]: Pt): Pt[] {
  const out: Pt[] = [];
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    out.push([x, y]);
    if (x === x1 && y === y1) return out;
    const e2 = 2 * err;
    if (e2 >= dy) [err, x] = [err + dy, x + sx];
    if (e2 <= dx) [err, y] = [err + dx, y + sy];
  }
}

/** 2x2 brush: left column light key, right column shade key. */
function brush(c: Canvas, [x, y]: Pt, light: string, shade: string): void {
  c.set(x, y, light).set(x, y + 1, light).set(x + 1, y, shade).set(x + 1, y + 1, shade);
}

/** Ink round every painted pixel (4-neighbours) that is still transparent. */
export function outline(c: Canvas): Canvas {
  const add: Pt[] = [];
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) {
      if (c.get(x, y) !== '.') continue;
      const near = [c.get(x - 1, y), c.get(x + 1, y), c.get(x, y - 1), c.get(x, y + 1)].some((k) => k !== '.' && k !== 'O');
      if (near) add.push([x, y]);
    }
  add.forEach(([x, y]) => c.set(x, y, 'O'));
  return c;
}

/**
 * One arm as a full-frame stamp. The shoulder joins the torso without a seam: the two pixels on the
 * torso outline next to the shoulder are repainted in the sleeve colour after the outline pass.
 */
export function armStamp(b: Build, side: Side, neck: Pt, pose: ArmPose): Stamp {
  const c = new Canvas();
  const s = shoulder(b, side, neck);
  const e = place(b, side, neck, pose.elbow);
  const h = place(b, side, neck, pose.hand);
  line(s, e).forEach((p) => brush(c, p, 'T', 't'));
  line(e, h).forEach((p) => brush(c, p, 'Y', 'Z'));
  brush(c, h, 'S', 's');
  if (pose.open) c.set(h[0] + (side === 'L' ? 2 : -1), h[1], 'S');
  outline(c);
  const seamX = side === 'L' ? GEO[b].outL + neck[0] - 12 : GEO[b].outR + neck[0] - 12;
  c.set(seamX, neck[1], 'T').set(seamX, neck[1] + 1, side === 'L' ? 'T' : 't');
  return { rows: c.rows(), x: 0, y: 0 };
}

/** The hand point (top-left of the 2x2 hand) for props held in the hand. */
export const handAt = (b: Build, side: Side, neck: Pt, pose: ArmPose): Pt => place(b, side, neck, pose.hand);
