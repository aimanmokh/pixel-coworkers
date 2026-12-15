import type { BodyView, Side } from './body-view';
import { sleeveInk } from './outfits/worn';
import { CX, rnd } from './pixels';
import { PROP_INKS, PROPS, type PropName } from './props';
import type { AnimePose } from './types';

/**
 * The poses with something in hand. Hands are placed in the person's own space: how far to the
 * side (side 1 positive), how far forward, and the row; then turned to the view, so one
 * description works from every angle. The near hand does the work.
 */

type Spot = readonly [across: number, forward: number, row: number];

interface HeldArm {
  readonly side: Side;
  readonly elbow: Spot;
  readonly hand: Spot;
  /** The hand goes to the face, so it follows the head. */
  readonly toFace?: boolean;
}
interface HeldThing {
  readonly name: PropName;
  readonly at: Spot;
  readonly toFace?: boolean;
}
interface Holding {
  readonly arms: readonly HeldArm[];
  readonly things: readonly HeldThing[];
}
/** `toward` is how much the person faces the viewer, 0 to 1. */
type Pose = (m: Side, tick: number, toward: number) => Holding;

const both = (hand: Spot, elbow: Spot): readonly HeldArm[] =>
  ([-1, 1] as const).map((side) => ({ side, hand: [side * hand[0], hand[1], hand[2]], elbow: [side * elbow[0], elbow[1], elbow[2]] }) as const);
const one = (side: Side, hand: Spot, elbow: Spot, toFace = false): HeldArm => ({ side, hand: [side * hand[0], hand[1], hand[2]], elbow: [side * elbow[0], elbow[1], elbow[2]], toFace });
const idle = (side: Side): HeldArm => one(side, [5, 0, 19], [5.2, 0, 17.5]);

/** Lifted to the mouth for half the loop, held at the chest for the rest. */
function taste(name: PropName): Pose {
  return (m, tick) => {
    const up = tick < 2;
    const arm = up ? one(m, [1.6, 5.2, 15], [4.6, 2.5, 18], true) : one(m, [2.6, 4, 17.5], [5, 1.5, 18.5]);
    return { arms: [arm, idle(-m as Side)], things: [{ name, at: up ? [m * 0.4, 6, 13.5] : [m * 2, 5, 16.5], toFace: up }] };
  };
}

const PINGPONG: ReadonlyArray<{ readonly hand: Spot; readonly elbow: Spot }> = [
  { hand: [6, 5, 18], elbow: [5.6, 1.5, 18.5] },
  { hand: [7, 0.6, 17], elbow: [6, 0, 18] },
  { hand: [4.5, 8, 17], elbow: [5.5, 4, 18] },
  { hand: [1.5, 7, 15.5], elbow: [4.5, 4, 17.5] },
];

const HOLD: Readonly<Record<string, Pose>> = {
  phone: (m) => ({ arms: [one(m, [5.4, -0.2, 12.5], [6.4, 1, 16.5], true), idle(-m as Side)], things: [{ name: 'phone', at: [m * 5.4, -0.6, 10.5], toFace: true }] }),
  drink: taste('mug'),
  eat: taste('bun'),
  read: () => ({ arms: both([3, 4.2, 18.5], [5, 1.5, 18.5]), things: [{ name: 'book', at: [0, 5, 17.5] }] }),
  carry: () => ({ arms: both([3.6, 4, 19], [5, 1.5, 18.5]), things: [{ name: 'box', at: [0, 5.2, 18] }] }),
  'hold-paper': () => ({ arms: both([2.6, 4, 18.5], [5, 1.5, 18.5]), things: [{ name: 'paper', at: [0, 4.8, 17.5] }] }),
  point: (m) => ({ arms: [one(m, [4.5, 7.5, 15], [5, 3, 16]), idle(-m as Side)], things: [{ name: 'finger', at: [m * 4.5, 9, 15] }] }),
  'write-board': (m, tick, toward) => {
    const x = 4.6 + [0, 0.8, 1.4, 0.8][tick]!;
    // Facing the viewer, the board is low in front of them, or the arm would cross the face.
    const y = Math.min(17.5, 9 + 13 * toward) + [0, 1, 0, -1][tick]!;
    return { arms: [one(m, [x, 8, y], [5.6, 4, 15 + 3 * toward]), idle(-m as Side)], things: [{ name: 'marker', at: [m * x, 8.5, y - 2] }] };
  },
  give: () => ({ arms: both([1.8, 6.2, 17], [4.6, 2.5, 17.5]), things: [{ name: 'folder', at: [0, 7.8, 16] }] }),
  stretch: (_, tick) => ({ arms: both([1.2 + [0, 0, 0.6, 0.6][tick]!, -1, -2], [6.8, -2.5, 5]), things: [] }),
  facepalm: (m) => ({ arms: [one(m, [1.2, 5, 14], [4.4, 3.5, 17.5], true), idle(-m as Side)], things: [{ name: 'palm', at: [0, 3.6, 11], toFace: true }] }),
  think: (m) => ({ arms: [one(-m as Side, [-2, 3.6, 18.5], [5, 2, 18.5]), one(m, [1.4, 4.6, 14.5], [3.8, 3.6, 18], true)], things: [] }),
  pingpong: (m, tick) => {
    const { hand, elbow } = PINGPONG[tick]!;
    return { arms: [one(m, hand, elbow), one(-m as Side, [4.6, 3, 17.5], [5.2, 1, 18])], things: [{ name: 'paddle', at: [m * hand[0], hand[1], hand[2] - 2] }] };
  },
  pet: (m, tick) => ({ arms: [one(m, [2.5 + [0, 0.8, 0, -0.8][tick]!, 6.5, 22], [4, 3.5, 19]), idle(-m as Side)], things: [] }),
};

const baseOf = (pose: AnimePose): string => (pose === 'think-chin' ? 'think' : pose.replace(/^sit-/, ''));
export const isHandPose = (pose: AnimePose): boolean => baseOf(pose) in HOLD;

interface Placed {
  readonly x: number;
  readonly y: number;
  /** Toward the viewer. */
  readonly depth: number;
}

function place(b: BodyView, [across, forward, row]: Spot, toFace = false): Placed {
  const angle = toFace ? b.headAngle : b.angle;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  return { x: CX + across * cos + forward * sin, y: row + forward * cos * 0.15, depth: forward * cos - across * sin };
}

type Put = (x: number, y: number, colour: number) => void;
/** The half of the drawing pass under way: behind the torso, or in front of it. */
interface Pass {
  readonly b: BodyView;
  readonly behind: boolean;
}
/** In front, things go over the head and hair; an upper arm stays under them. */
function putOf({ b, behind }: Pass, overHead: boolean): Put {
  return !behind && overHead ? (x, y, colour) => b.above(x, y + b.bob, colour) : (x, y, colour) => b.upper(x, y, colour);
}

interface LimbInk {
  readonly light: number;
  readonly mid: number;
  readonly edge: number;
}
/** A two-pixel-thick run between two places. */
function limb(put: Put, from: Placed, to: Placed, ink: LimbInk): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y))));
  for (let k = 0; k <= steps; k++) {
    const x = rnd(from.x + ((to.x - from.x) * k) / steps - 0.5);
    const y = rnd(from.y + ((to.y - from.y) * k) / steps - 0.5);
    put(x, y, ink.light);
    put(x + 1, y, ink.mid);
    put(x, y + 1, ink.mid);
    put(x + 1, y + 1, ink.edge);
  }
}

/** The sleeve's three shades, and whether it covers the forearm. */
function sleeveOf(b: BodyView): { readonly shades: readonly [number, number, number]; readonly long: boolean } {
  const w = b.worn;
  if (!w) return { shades: b.colours.top, long: b.look.longSleeves };
  return { shades: [sleeveInk(w, 2, 0, NO_CUFF), sleeveInk(w, 2, 1, NO_CUFF), sleeveInk(w, 2, 2, NO_CUFF)], long: w.top.sleeve.length > 3 };
}
const NO_CUFF = 9;

function drawArm(pass: Pass, arm: HeldArm): void {
  const { b, behind } = pass;
  const { shades: [l, m, d], long } = sleeveOf(b);
  const [skin, skinMid] = b.colours.skin;
  const far = -arm.side * b.sin < -0.2;
  const sleeve: LimbInk = far ? { light: m, mid: d, edge: d } : { light: l, mid: m, edge: d };
  const bare: LimbInk = { light: far ? skinMid : skin, mid: skinMid, edge: skinMid };
  const shoulder = place(b, [arm.side * (b.shoulder - 0.4), 0, 16.5]);
  const elbow = place(b, arm.elbow);
  const hand = place(b, arm.hand, arm.toFace);
  if (shoulder.depth < -0.2 === behind) limb(putOf(pass, arm.elbow[2] < 12), shoulder, elbow, sleeve);
  if (hand.depth < -0.2 !== behind) return;
  const put = putOf(pass, true);
  limb(put, elbow, hand, long ? sleeve : bare);
  limb(put, hand, hand, bare);
}

function drawThing(pass: Pass, thing: HeldThing): void {
  const { b, behind } = pass;
  const at = place(b, thing.at, thing.toFace);
  if (at.depth < -0.2 !== behind) return;
  const sin = Math.sin(thing.toFace ? b.headAngle : b.angle);
  const art = PROPS[thing.name][Math.abs(sin) > 0.6 ? 'side' : 'front'];
  const put = putOf(pass, true);
  const wide = art[0]!.length;
  const left = rnd(at.x - wide / 2 + 0.5);
  const top = rnd(at.y - art.length / 2);
  const [S, s, D] = b.colours.skin;
  const inks: Readonly<Record<string, number>> = { S, s, D };
  art.forEach((row, j) => {
    for (let i = 0; i < wide; i++) {
      const ch = row[sin < -0.1 ? wide - 1 - i : i]!;
      if (ch !== '.') put(left + i, top + j, inks[ch] ?? PROP_INKS[ch]!);
    }
  });
}

function holdingOf(b: BodyView): Holding {
  return HOLD[baseOf(b.pose)]!(b.sin < 0 ? 1 : -1, ((b.tick % 4) + 4) % 4, Math.max(0, b.cos));
}

function pass(b: BodyView, behind: boolean): void {
  const { arms, things } = holdingOf(b);
  const pass: Pass = { b, behind };
  const near = (a: HeldArm): number => -a.side * b.sin;
  for (const thing of behind ? things : []) drawThing(pass, thing);
  for (const arm of [...arms].sort((p, q) => near(p) - near(q))) drawArm(pass, arm);
  for (const thing of behind ? [] : things) drawThing(pass, thing);
}

/** What is behind the torso from here: the far arm, and whatever is held when facing away. */
export const heldBefore = (b: BodyView): void => pass(b, true);
/** What is in front of it. */
export const heldAfter = (b: BodyView): void => pass(b, false);
