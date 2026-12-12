/**
 * Chibi prototype bodies (docs/CHIBI.md): bald head, torso, arms and legs assembled per frame from
 * the anchor table below, the same contract as the production library (head box top-left per
 * frame, neck point, hip point) at chibi proportions.
 */
import type { Sprite } from '../format';
import type { Rows } from '../people/kit';
import { add, at, FEET, flipRows, HEAD_REST, NECK_OFFSET, paint, swapKeys, withShadow, type Build, type Stamp, type View, type XY } from './kit';

/* ------------------------------------------------------------------ head (shared by every build) */

/** Bald head, 14x12 with outline. se: ear on screen-left, face pushed right. ne: back of the head. */
export const HEAD_ART: Record<View, Rows> = {
  se: [
    '....OOOOOO....',
    '..OOSSSSSSOO..',
    '.OSSSSSSSSSSO.',
    'OSSSSSSSSSSSSO',
    'OSSSSSSSSSSSSO',
    'OSSSSSSSSSSSsO',
    'OSsSSSSSSSSSsO',
    'OSsSSSSSSSSSsO',
    'OSSSSSSSSSSssO',
    '.OSSSSSSSSSsO.',
    '..OOSSSSSsOO..',
    '....OOOOOO....',
  ],
  ne: [
    '....OOOOOO....',
    '..OOSSSSSSOO..',
    '.OSSSSSSSSSSO.',
    'OSSSSSSSSSSSSO',
    'OSSSSSSSSSSSSO',
    'OSSSSSSSSSSSsO',
    'OSSSSSSSSSsSsO',
    'OSSSSSSSSSsSsO',
    'OSSSSSSSSSSssO',
    '.OSSSSSSSSSsO.',
    '..OOSSSSSsOO..',
    '....OOOOOO....',
  ],
};

/* ------------------------------------------------------------------ builds */

interface Geo {
  /** Torso outline columns at rest. */
  readonly outL: number;
  readonly outR: number;
  /** Leg interiors [x0, x1] (screen-left, screen-right); the shared outline sits between them. */
  readonly legL: readonly [number, number];
  readonly legR: readonly [number, number];
}

export const GEO: Record<Build, Geo> = {
  slim: { outL: 8, outR: 14, legL: [9, 10], legR: [12, 13] },
  average: { outL: 8, outR: 15, legL: [9, 10], legR: [12, 14] },
  broad: { outL: 7, outR: 16, legL: [8, 10], legR: [12, 15] },
};

/** Torso: rows neck-1 .. neck+6 (shoulder line hidden under the chin, 5 rows of top, 2 of trousers). */
function torsoRows(b: Build): string[] {
  const n = GEO[b].outR - GEO[b].outL - 1;
  const top = (k: string, edge: string): string => `O${k.repeat(n - 1)}${edge}O`;
  return [
    `.${'O'.repeat(n)}.`,
    top('T', 't'),
    top('T', 't'),
    top('T', 't'),
    top('T', 't'),
    `O${'t'.repeat(n)}O`,
    top('P', 'p'),
    top('P', 'p'),
  ];
}

const torso = (b: Build, neck: XY): Stamp => at(torsoRows(b), GEO[b].outL + neck[0] - 12, neck[1] - 1);

/* ------------------------------------------------------------------ arms */

export type ArmState = 'rest' | 'in' | 'out' | 'short' | 'typeUp' | 'typeDown' | 'typeBackUp' | 'typeBackDown';

/**
 * Screen-left arm, 7 wide, column 4 = the torso's left outline, top row = neck-1.
 * 'in' crosses in front of the belly (near arm swinging forward), 'out' swings away from the body,
 * 'short' is foreshortened (hand 1 px higher). Right arms are these mirrored, forearm in shade.
 */
const ARM_L: Record<ArmState, Rows> = {
  rest: ['..OOO..', '.OTTTT.', '.OTTT..', '.OTTO..', '.OYYO..', '.OYZO..', '.OSSO..', '..OO...'],
  in: ['..OOO..', '.OTTTT.', '.OTTT..', '..OTTO.', '..OYYO.', '..OSSO.', '...OO..'],
  out: ['..OOO..', '.OTTTT.', '.OTTT..', 'OTTO...', 'OYYO...', 'OSSO...', '.OO....'],
  short: ['..OOO..', '.OTTTT.', '.OTTT..', '.OTTO..', '.OYZO..', '.OSSO..', '..OO...'],
  // typing, se: forearm reaches forward-right across the lap to the keyboard
  typeUp: ['..OOO..', '.OTTTT.', '.OTTT..', '.OTTOOO', '..OYYYS', '...OOSs', '.....O.'],
  typeDown: ['..OOO..', '.OTTTT.', '.OTTT..', '.OTTOO.', '..OYYYO', '...OYSS', '....OsO', '.....O.'],
  // typing, seen from behind: the forearm is hidden in front of the body, only the elbow shows
  typeBackUp: ['..OOO..', '.OTTTT.', '.OTTT..', '.OtTO..', '..OO...'],
  typeBackDown: ['..OOO..', '.OTTTT.', '.OTTT..', '.OTTO..', '.OttO..', '..OO...'],
};

const SHADE = { Y: 'Z', S: 's' } as const;
const ARM_STATES = Object.keys(ARM_L) as ArmState[];
const ARM_R: Partial<Record<ArmState, Rows>> = {};
for (const k of ARM_STATES) ARM_R[k] = swapKeys(flipRows(ARM_L[k]), SHADE);
const armRight = (s: ArmState): Rows => ARM_R[s] ?? ARM_L[s];

const armL = (b: Build, neck: XY, s: ArmState): Stamp => at(ARM_L[s], GEO[b].outL + neck[0] - 12 - 4, neck[1] - 1);
const armR = (b: Build, neck: XY, s: ArmState): Stamp => at(armRight(s), GEO[b].outR + neck[0] - 12 - 2, neck[1] - 1);

/** se typing, far arm: the hand peeks out to the right of the body at the keyboard. */
const TYPE_FAR: Record<'up' | 'down', Rows> = {
  up: ['..OOO..', '.TTTTO.', '..TTtO.', '..OttOO', '..OZZSO', '...OOsO', '.....O.'],
  down: ['..OOO..', '.TTTTO.', '..TTtO.', '..OttO.', '..OZZOO', '...OZSO', '....OsO', '.....O.'],
};
const typeFar = (b: Build, neck: XY, s: 'up' | 'down'): Stamp => at(TYPE_FAR[s], GEO[b].outR + neck[0] - 12 - 2, neck[1] - 1);

/* ------------------------------------------------------------------ legs */

interface Foot {
  /** Sole rises this many px (passing / heel-up foot). */
  readonly lift?: number;
  /** Sole sits this many px lower (forward foot, nearer the viewer). */
  readonly drop?: number;
}

/**
 * Standing / walking legs, generated so they always reach the floor whatever the hip height:
 * pants from the torso bottom to the hip row, two stubby legs, 2-row shoes with the toe pointing
 * the way the person faces (right in both views), and a sole outline. The near leg is drawn last.
 */
function legs(b: Build, view: View, hipY: number, torsoBottom: number, l: Foot = {}, r: Foot = {}): Stamp[] {
  const g = GEO[b];
  const W = 24;
  const H = 32;
  const grid = Array.from({ length: H }, () => Array.from({ length: W }, () => '.'));
  const put = (x: number, y: number, k: string): void => {
    if (x >= 0 && y >= 0 && x < W && y < H) grid[y]![x] = k;
  };
  for (let y = torsoBottom + 1; y <= hipY; y++) {
    put(g.outL, y, 'O');
    put(g.outR, y, 'O');
    for (let x = g.outL + 1; x < g.outR; x++) put(x, y, x === g.outR - 1 ? 'p' : 'P');
  }
  const leg = ([x0, x1]: readonly [number, number], f: Foot, shadeLast: boolean): void => {
    const sole = 30 - (f.lift ?? 0) + (f.drop ?? 0);
    const shoeTop = sole - 2;
    for (let y = hipY + 1; y < shoeTop; y++) {
      put(x0 - 1, y, 'O');
      put(x1 + 1, y, 'O');
      for (let x = x0; x <= x1; x++) put(x, y, shadeLast && x === x1 ? 'p' : 'P');
    }
    // shoe: rounded toe on the facing side (right)
    for (let x = x0 - 1; x <= x1 + 1; x++) put(x, shoeTop, x === x0 - 1 || x === x1 + 1 ? 'O' : 'B');
    for (let x = x0 - 1; x <= x1 + 2; x++) put(x, shoeTop + 1, x === x0 - 1 || x === x1 + 2 ? 'O' : 'B');
    for (let x = x0; x <= x1 + 1; x++) put(x, sole, 'O');
    if (view === 'se') put(x0, shoeTop, 'i'); // toe-cap glint on the lit side
  };
  const near = view === 'se' ? 'L' : 'R';
  if (near === 'L') {
    leg(g.legR, r, true);
    leg(g.legL, l, false);
  } else {
    leg(g.legL, l, false);
    leg(g.legR, r, true);
  }
  return [at(grid.map((row) => row.join('')), 0, 0)];
}

/** Seated lower body (average build drawn; other builds would get their own in the full redraw). */
const SEAT: Record<View, Rows> = {
  se: [
    '..OPPPPPPpO.',
    '..OPPPPPPPpO',
    '..OPPOPPPPpO',
    '..OBBOOBBBBO',
    '..OiBBOiBBBO',
    '...OOO.OOOO.',
  ],
  ne: ['..OPPPPPpO..', '..OPPPPPpO..', '...OOOOOO...'],
};
const seat = (view: View, hipY: number): Stamp => at(SEAT[view], 6, hipY - 1);

/* ------------------------------------------------------------------ frame specs and anchors */

interface FrameSpec {
  /** Head-box top-left. */
  readonly head: XY;
  /** Neck point (torso layers). */
  readonly neck: XY;
  /** Hip point (seat / skirt layers). */
  readonly hip: XY;
  readonly arms: readonly [ArmState | 'farUp' | 'farDown', ArmState | 'farUp' | 'farDown'];
  readonly feet?: readonly [Foot, Foot];
  readonly seated?: boolean;
}

const REST_NECK = add(HEAD_REST, NECK_OFFSET); // (12, 17)
const REST_HIP: XY = [12, 24];
const SIT_NECK: XY = [12, 20];
const SIT_HIP: XY = [12, 27];

const f = (dHead: XY, dNeck: XY, dHip: XY, arms: FrameSpec['arms'], feet?: FrameSpec['feet'], seated = false): FrameSpec => {
  const neck = add(seated ? SIT_NECK : REST_NECK, dNeck);
  return { head: add(add(neck, [-NECK_OFFSET[0], -NECK_OFFSET[1]]), dHead), neck, hip: add(seated ? SIT_HIP : REST_HIP, dHip), arms, feet, seated };
};

export type ChibiAnim = 'idle' | 'walk' | 'sit' | 'sit-type';

export const CHIBI_ANIMS: Record<ChibiAnim, { readonly frames: number; readonly fps: number }> = {
  idle: { frames: 4, fps: 4 },
  walk: { frames: 8, fps: 12 },
  sit: { frames: 2, fps: 2 },
  'sit-type': { frames: 4, fps: 8 },
};

/**
 * Per-anim frame specs. `near`/`far` arms are resolved per view (se: near = screen-left).
 * Walk: contact, squash (body down 1, head down 2 so the chin sinks into the shoulders), passing,
 * up (body up 1), then the other foot. Idle: breathe out (shoulders and head down 1), sway the
 * head 1 px toward the face, breathe in, sway back: the head traces a small loop.
 */
function specs(anim: ChibiAnim, view: View): FrameSpec[] {
  const nearIsLeft = view === 'se';
  const pair = (near: ArmState, far: ArmState): FrameSpec['arms'] => (nearIsLeft ? [near, far] : [far, near]);
  switch (anim) {
    case 'idle':
      return [
        f([0, 0], [0, 0], [0, 0], ['rest', 'rest']),
        f([0, 0], [0, 1], [0, 0], ['rest', 'rest']),
        f([1, 0], [0, 1], [0, 0], ['rest', 'rest']),
        f([1, 0], [0, 0], [0, 0], ['rest', 'rest']),
      ];
    case 'walk': {
      const A: [Foot, Foot] = [{ drop: 1 }, { lift: 1 }];
      const B: [Foot, Foot] = [{ lift: 1 }, { drop: 1 }];
      const passA: [Foot, Foot] = [{}, { lift: 2 }];
      const passB: [Foot, Foot] = [{ lift: 2 }, {}];
      const swingA = pair('out', 'in');
      const swingB = pair('in', 'short');
      // feet given as [screen-left, screen-right]
      return [
        f([0, 0], [0, 0], [0, 0], swingA, A),
        f([0, 1], [0, 1], [0, 1], swingA, A),
        f([0, 0], [0, 0], [0, 0], ['rest', 'rest'], passA),
        f([0, 0], [0, -1], [0, -1], ['rest', 'rest'], passA),
        f([0, 0], [0, 0], [0, 0], swingB, B),
        f([0, 1], [0, 1], [0, 1], swingB, B),
        f([0, 0], [0, 0], [0, 0], ['rest', 'rest'], passB),
        f([0, 0], [0, -1], [0, -1], ['rest', 'rest'], passB),
      ];
    }
    case 'sit':
      return [f([0, 0], [0, 0], [0, 0], ['rest', 'rest'], undefined, true), f([0, 0], [0, 1], [0, 0], ['rest', 'rest'], undefined, true)];
    case 'sit-type':
      if (view === 'se')
        return [
          f([0, 0], [0, 0], [0, 0], ['typeUp', 'farDown'], undefined, true),
          f([0, 0], [0, 0], [0, 0], ['typeDown', 'farDown'], undefined, true),
          f([0, 0], [0, 0], [0, 0], ['typeDown', 'farUp'], undefined, true),
          f([0, 0], [0, 0], [0, 0], ['typeDown', 'farDown'], undefined, true),
        ];
      return [
        f([0, 0], [0, 0], [0, 0], ['typeBackUp', 'typeBackDown'], undefined, true),
        f([0, 0], [0, 0], [0, 0], ['typeBackDown', 'typeBackDown'], undefined, true),
        f([0, 0], [0, 0], [0, 0], ['typeBackDown', 'typeBackUp'], undefined, true),
        f([0, 0], [0, 0], [0, 0], ['typeBackDown', 'typeBackDown'], undefined, true),
      ];
  }
}

function frame(b: Build, view: View, s: FrameSpec): string[] {
  const [lArm, rArm] = s.arms;
  const left = lArm === 'farUp' || lArm === 'farDown' ? undefined : armL(b, s.neck, lArm);
  const right = rArm === 'farUp' ? typeFar(b, s.neck, 'up') : rArm === 'farDown' ? typeFar(b, s.neck, 'down') : armR(b, s.neck, rArm);
  const torsoBottom = s.neck[1] + 6;
  const lower = s.seated ? [seat(view, s.hip[1])] : legs(b, view, s.hip[1], torsoBottom, s.feet?.[0], s.feet?.[1]);
  // far arm behind the torso, near arm in front of it
  const nearLeft = view === 'se';
  const behind = nearLeft ? right : left;
  const front = nearLeft ? left : right;
  const rows = paint([behind, ...lower, torso(b, s.neck), front, at(HEAD_ART[view], s.head[0], s.head[1])]);
  const [x0, x1] = s.seated ? [7, 17] : [6, 17];
  return withShadow(rows, x0, x1);
}

export interface ChibiBody {
  readonly sprite: Sprite;
  readonly head: readonly XY[];
  readonly neck: readonly XY[];
  readonly hip: readonly XY[];
}

export const chibiName = (b: Build, anim: ChibiAnim, view: View): string => `chibi-${b}-${anim}-${view}`;

export function chibiBody(b: Build, anim: ChibiAnim, view: View): ChibiBody {
  const list = specs(anim, view);
  const meta = CHIBI_ANIMS[anim];
  return {
    sprite: {
      name: chibiName(b, anim, view),
      anchor: FEET,
      fps: meta.fps,
      note: `Chibi ${b} ${anim} (${view}), ${meta.frames} frames at ${meta.fps} fps. Frame 24x32, anchor (12, 31) = floor between the feet.`,
      frames: list.map((s) => frame(b, view, s)),
    },
    head: list.map((s) => s.head),
    neck: list.map((s) => s.neck),
    hip: list.map((s) => s.hip),
  };
}
