/**
 * Chibi v2 bodies at 2x (average build): the big anime head (head.ts), a small simple body in
 * clean cel shading (T light, t shade, + deep fold; P p ~ for trousers), chunky 4 px arms kept apart
 * from the torso by ink, stubby legs. Assembled per frame from specs like the live library, so the
 * anchor tables come out of the same data. Frame 48x56, anchor (24, 39 + 16) = (24, 55).
 */
import type { Sprite } from '../format';
import { headGrid } from './head';
import { FEET, GEO, Grid, HEAD_REST, HIP_REST, NECK_OFFSET, outline, type Pt, type View } from './kit';

const add = ([x, y]: Pt, [dx, dy]: Pt): Pt => [x + dx, y + dy];

/* ------------------------------------------------------------------ torso */

/** Torso: rows neck-1 .. neck+12: shoulder line under the chin, 9 rows of top, hem, 2 rows of trousers. */
function torso(g: Grid, [nx, ny]: Pt): void {
  const l = GEO.outL + nx - 24;
  const r = GEO.outR + nx - 24;
  for (let y = ny - 1; y <= ny + 12; y++) {
    g.set(l, y, 'O').set(r, y, 'O');
    const row = y - ny;
    for (let x = l + 1; x < r; x++) {
      const fromRight = r - 1 - x;
      let k: string;
      if (row === -1) k = 'O';
      else if (row <= 8) k = fromRight === 0 ? '+' : fromRight <= 3 ? 't' : row >= 6 && x === l + 6 ? 't' : 'T';
      else if (row === 9) k = fromRight <= 1 ? '+' : 't';
      else k = fromRight === 0 ? '~' : fromRight <= 3 ? 'p' : 'P';
      g.set(x, y, k);
    }
  }
}

/* ------------------------------------------------------------------ arms */

type Side = 'L' | 'R';
export interface ArmPose {
  readonly elbow: Pt;
  readonly hand: Pt;
}
const arm = (ex: number, ey: number, hx: number, hy: number): ArmPose => ({ elbow: [ex, ey], hand: [hx, hy] });

export const ARMS2 = {
  rest: arm(0, 5, 0, 8),
  in: arm(1, 5, 3, 8),
  out: arm(-2, 5, -3, 7),
  short: arm(0, 4, 0, 7),
  lap: arm(0, 6, 6, 9),
  type: arm(0, 6, 8, 6),
  typeDown: arm(0, 6, 8, 7),
  typeFar: arm(-2, 6, -6, 6),
  typeFarDown: arm(-2, 6, -6, 7),
  elbow: arm(-2, 6, 3, 5),
  elbowDown: arm(-2, 6, 3, 6),
} as const satisfies Record<string, ArmPose>;
export type ArmName = keyof typeof ARMS2;

function shoulder(side: Side, [nx, ny]: Pt): Pt {
  const dx = nx - 24;
  return side === 'L' ? [GEO.outL - 4 + dx, ny] : [GEO.outR + 1 + dx, ny];
}
function place(side: Side, neck: Pt, [ox, oy]: Pt): Pt {
  const [sx, sy] = shoulder(side, neck);
  return side === 'L' ? [sx + ox, sy + oy] : [sx - ox, sy + oy];
}

function line([x0, y0]: Pt, [x1, y1]: Pt): Pt[] {
  const out: Pt[] = [];
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let [x, y] = [x0, y0];
  for (;;) {
    out.push([x, y]);
    if (x === x1 && y === y1) return out;
    const e2 = 2 * err;
    if (e2 >= dy) [err, x] = [err + dy, x + sx];
    if (e2 <= dx) [err, y] = [err + dx, y + sy];
  }
}

/** 4x2 brush: three light columns, one shade column. */
const brush = (g: Grid, [x, y]: Pt, light: string, shade: string): void => {
  for (const yy of [y, y + 1]) g.set(x, yy, light).set(x + 1, yy, light).set(x + 2, yy, light).set(x + 3, yy, shade);
};

function armGrid(side: Side, neck: Pt, pose: ArmPose): Grid {
  const g = new Grid();
  const s = shoulder(side, neck);
  const e = place(side, neck, pose.elbow);
  const h = place(side, neck, pose.hand);
  line(s, e).forEach((p) => brush(g, p, 'T', 't'));
  line(e, h).forEach((p) => brush(g, p, 'Y', 'Z'));
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) g.set(h[0] + i, h[1] + j, i === 3 || j === 3 ? 's' : 'S');
  outline(g);
  const seam = side === 'L' ? GEO.outL + neck[0] - 24 : GEO.outR + neck[0] - 24;
  g.set(seam, neck[1], 'T').set(seam, neck[1] + 1, side === 'L' ? 'T' : 't');
  return g;
}

/* ------------------------------------------------------------------ legs */

interface Foot {
  readonly lift?: number;
  readonly drop?: number;
}

function trousers(g: Grid, from: number, to: number): void {
  for (let y = from; y <= to; y++) {
    g.set(GEO.outL, y, 'O').set(GEO.outR, y, 'O');
    for (let x = GEO.outL + 1; x < GEO.outR; x++) g.set(x, y, x >= GEO.outR - 3 ? (x === GEO.outR - 1 ? '~' : 'p') : 'P');
  }
}

function leg(g: Grid, [x0, x1]: readonly [number, number], top: number, f: Foot, near: boolean, view: View): void {
  const sole = 54 - (f.lift ?? 0) + (f.drop ?? 0);
  const shoeTop = sole - 3;
  for (let y = top; y < shoeTop; y++) {
    g.set(x0 - 1, y, 'O').set(x1 + 1, y, 'O');
    for (let x = x0; x <= x1; x++) g.set(x, y, x === x1 ? (near ? 'p' : '~') : x === x1 - 1 ? 'p' : 'P');
  }
  for (let j = 0; j < 3; j++) {
    const right = x1 + 1 + (j >= 1 ? 1 : 0);
    for (let x = x0 - 1; x <= right; x++) g.set(x, shoeTop + j, x === x0 - 1 || x === right ? 'O' : j === 2 ? 'k' : 'B');
  }
  for (let x = x0; x <= x1 + 1; x++) g.set(x, sole, 'O');
  if (view === 'se') g.set(x0, shoeTop, 'i').set(x0 + 1, shoeTop, 'i');
}

function legsGrid(view: View, hipY: number, bottom: number, l: Foot = {}, r: Foot = {}): Grid {
  const g = new Grid();
  trousers(g, bottom + 1, hipY);
  if (view === 'se') {
    leg(g, GEO.legR, hipY + 1, r, false, view);
    leg(g, GEO.legL, hipY + 1, l, true, view);
  } else {
    leg(g, GEO.legL, hipY + 1, l, false, view);
    leg(g, GEO.legR, hipY + 1, r, true, view);
  }
  return g;
}

/** Seated: the hips stay at the standing hip row (chair height); se thighs come toward the viewer. */
function seatedGrid(view: View, hipY: number, bottom: number): Grid {
  const g = new Grid();
  trousers(g, bottom + 1, hipY + 2);
  if (view === 'ne') {
    for (let x = GEO.outL; x <= GEO.outR; x++) g.set(x, hipY + 3, 'O');
    return g;
  }
  for (let y = hipY + 1; y <= hipY + 3; y++) {
    g.set(GEO.outR + 1, y, 'O').set(GEO.outR, y, 'p');
  }
  for (let x = GEO.outL; x <= GEO.outR + 1; x++) g.set(x, hipY + 3, x === GEO.outL || x === GEO.outR + 1 ? 'O' : x >= GEO.outR - 2 ? 'p' : 'P');
  const shin = ([x0, x1]: readonly [number, number], near: boolean): void => {
    for (let y = hipY + 4; y <= hipY + 6; y++) {
      g.set(x0, y, 'O').set(x1 + 2, y, 'O');
      for (let x = x0 + 1; x <= x1 + 1; x++) g.set(x, y, x === x1 + 1 ? (near ? 'p' : '~') : 'P');
    }
    for (let j = 0; j < 3; j++) for (let x = x0; x <= x1 + 3; x++) g.set(x, hipY + 7 + j, x === x0 || x === x1 + 3 ? 'O' : j === 2 ? 'k' : 'B');
    g.set(x0 + 1, hipY + 7, 'i');
    for (let x = x0 + 1; x <= x1 + 2; x++) g.set(x, hipY + 10, 'O');
  };
  shin(GEO.legR, false);
  shin(GEO.legL, true);
  return g;
}

/* ------------------------------------------------------------------ specs and sprites */

export type Chibi2Anim = 'idle' | 'walk' | 'sit' | 'sit-type';
export const ANIMS2: Readonly<Record<Chibi2Anim, { readonly frames: number; readonly fps: number }>> = {
  idle: { frames: 4, fps: 4 },
  walk: { frames: 8, fps: 12 },
  sit: { frames: 2, fps: 2 },
  'sit-type': { frames: 4, fps: 8 },
};

interface Spec {
  readonly head: Pt;
  readonly neck: Pt;
  readonly hip: Pt;
  readonly near: ArmName;
  readonly far: ArmName;
  readonly feet?: readonly [Foot, Foot];
  readonly seated?: boolean;
}

const REST_NECK = add(HEAD_REST, NECK_OFFSET);
function spec(o: { n?: Pt; h?: Pt; hip?: Pt; near?: ArmName; far?: ArmName; feet?: readonly [Foot, Foot]; seated?: boolean } = {}): Spec {
  const neck = add(REST_NECK, o.n ?? [0, 0]);
  const head = add(add(neck, [-NECK_OFFSET[0], -NECK_OFFSET[1]]), o.h ?? [0, 0]);
  return { head, neck, hip: add(HIP_REST, o.hip ?? [0, 0]), near: o.near ?? 'rest', far: o.far ?? 'rest', feet: o.feet, seated: o.seated };
}

/** Snappy walk: contact, squash (body down 2, head down 3), passing, up 1; then the other foot. */
function walk(view: View): Spec[] {
  const A: [Foot, Foot] = [{ drop: 1 }, { lift: 2 }];
  const B: [Foot, Foot] = [{ lift: 2 }, { drop: 1 }];
  const pA: [Foot, Foot] = [{}, { lift: 3 }];
  const pB: [Foot, Foot] = [{ lift: 3 }, {}];
  const a = view === 'se' ? { near: 'out' as const, far: 'in' as const } : { near: 'in' as const, far: 'out' as const };
  const b = view === 'se' ? { near: 'in' as const, far: 'short' as const } : { near: 'short' as const, far: 'in' as const };
  return [
    spec({ ...a, feet: A }),
    spec({ ...a, feet: A, n: [0, 2], h: [0, 1], hip: [0, 2] }),
    spec({ feet: pA }),
    spec({ feet: pA, n: [0, -1], hip: [0, -1] }),
    spec({ ...b, feet: B }),
    spec({ ...b, feet: B, n: [0, 2], h: [0, 1], hip: [0, 2] }),
    spec({ feet: pB }),
    spec({ feet: pB, n: [0, -1], hip: [0, -1] }),
  ];
}

function typing(view: View): Spec[] {
  const s = (near: ArmName, far: ArmName): Spec => spec({ near, far, seated: true });
  if (view === 'ne') return [s('elbow', 'elbowDown'), s('elbowDown', 'elbowDown'), s('elbowDown', 'elbow'), s('elbowDown', 'elbowDown')];
  return [s('type', 'typeFarDown'), s('typeDown', 'typeFarDown'), s('typeDown', 'typeFar'), s('typeDown', 'typeFarDown')];
}

export function specs2(anim: Chibi2Anim, view: View): Spec[] {
  switch (anim) {
    case 'idle':
      return [spec(), spec({ n: [0, 1] }), spec({ n: [0, 1], h: [1, 0] }), spec({ h: [1, 0] })];
    case 'walk':
      return walk(view);
    case 'sit': {
      const near: ArmName = view === 'se' ? 'lap' : 'rest';
      return [spec({ near, seated: true }), spec({ near, seated: true, n: [0, 1] })];
    }
    case 'sit-type':
      return typing(view);
  }
}

function frame(view: View, s: Spec): { body: string[]; front: string[] } {
  const nearSide: Side = view === 'se' ? 'L' : 'R';
  const nearArm = armGrid(nearSide, s.neck, ARMS2[s.near]);
  const farArm = armGrid(nearSide === 'L' ? 'R' : 'L', s.neck, ARMS2[s.far]);
  const bottom = s.neck[1] + 12;
  const g = new Grid();
  g.over(farArm);
  if (view === 'ne') g.over(nearArm);
  g.over(s.seated ? seatedGrid(view, s.hip[1], bottom) : legsGrid(view, s.hip[1], bottom, s.feet?.[0], s.feet?.[1]));
  torso(g, s.neck);
  if (view === 'se') g.over(nearArm);
  const head = headGrid(view);
  g.over(head, s.head[0], s.head[1]);
  for (let x = 13; x <= 35; x++) if (g.get(x, 55) === '.') g.set(x, 55, '*');
  // the near arm again for the -front layer (over the tops), minus where the head covers it
  const front = new Grid();
  if (view === 'se') front.over(nearArm);
  for (let y = 0; y < head.h; y++) for (let x = 0; x < head.w; x++) if (head.get(x, y) !== '.') front.set(x + s.head[0], y + s.head[1], '.');
  return { body: g.rows(), front: front.rows() };
}

export interface Chibi2Body {
  readonly sprites: readonly Sprite[];
  readonly name: string;
  readonly head: readonly Pt[];
  readonly neck: readonly Pt[];
  readonly hip: readonly Pt[];
}

export const body2Name = (anim: Chibi2Anim, view: View): string => `chibi2-average-${anim}-${view}`;

export function body2(anim: Chibi2Anim, view: View): Chibi2Body {
  const list = specs2(anim, view);
  const made = list.map((s) => frame(view, s));
  const name = body2Name(anim, view);
  const fps = ANIMS2[anim].fps;
  return {
    name,
    sprites: [
      { name, anchor: FEET, fps, frames: made.map((m) => m.body), note: `Chibi v2 average ${anim} (${view}), 48x56, anchor (24, 55) = floor between the feet.` },
      { name: `${name}-front`, anchor: FEET, fps, frames: made.map((m) => m.front), note: `Near arm of ${name}, redrawn over the top layers.` },
    ],
    head: list.map((s) => s.head),
    neck: list.map((s) => s.neck),
    hip: list.map((s) => s.hip),
  };
}
