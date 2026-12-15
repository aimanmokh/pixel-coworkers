import { wornOf, type Worn } from './outfits/worn';
import type { LookColours } from './palette';
import { PixelGrid, rnd } from './pixels';
import type { AnimeLook, AnimePose } from './types';

/** Everything the parts of the body share while one is drawn. Side 1 is the person's left arm or leg. */
export type Side = 1 | -1;

export interface BodyPose {
  /** Which way the body faces, in radians. */
  readonly angle: number;
  /** Which way the head faces, for hands that go to the face. */
  readonly headAngle: number;
  readonly pose: AnimePose;
  readonly phase: number | null;
  readonly tick: number;
  /** Rows the upper body sits lower than the model's rest height. */
  readonly bob: number;
  /** Columns the hem and what hangs on the chest swing aside. */
  readonly clothSway: number;
  readonly dangle: number;
  /** Columns the shoulders are ahead of the hips, and rows they are down (part of the bob). */
  readonly sway: number;
  readonly dip: number;
}

export interface BodyView extends BodyPose {
  readonly look: AnimeLook;
  readonly colours: LookColours;
  /** The outfit, or null in the approved six's own clothes. */
  readonly worn: Worn | null;
  readonly sin: number;
  readonly cos: number;
  /** Swing and lift of the stride; 0 when standing. */
  readonly swing: number;
  readonly rise: number;
  readonly seated: boolean;
  /** Half the shoulder width, where the arms hang. */
  readonly shoulder: number;
  /** Legs first to last: the far one, then the near one. */
  readonly order: readonly [Side, Side];
  /** The body, under the head. */
  readonly under: PixelGrid;
  /** Arms and things held in front of the head and hair. */
  readonly over: PixelGrid;
  /** Where a spot of the upper body is, with the bob and any forward lean. */
  placed(x: number, y: number): readonly [x: number, y: number];
  /** Paint on the upper body: follows the bob and any forward lean. */
  upper(x: number, y: number, colour: number): void;
  /** Paint in front of the head, moving with the shoulders; rows are not bobbed. */
  above(x: number, y: number, colour: number): void;
}

/** How far a pose bends the upper body forward: columns at the shoulders, and rows it drops. */
export interface Lean {
  readonly reach: number;
  readonly drop: number;
}
const LEANS: Readonly<Partial<Record<AnimePose, Lean>>> = { bow: { reach: 4, drop: 2 }, pet: { reach: 2.5, drop: 1 } };
export const leanOf = (pose: AnimePose): Lean | null => LEANS[pose] ?? null;

const HIP = 21;
/** A start or stop shifts the body above this row. */
const WAIST = 19;
/** Share of the lean at a row: none at the hips, all of it at the shoulders. */
const leanAt = (y: number): number => Math.min(1, Math.max(0, (HIP - y) / 6));

export function bodyView(look: AnimeLook, colours: LookColours, pose: BodyPose): BodyView {
  const sin = Math.sin(pose.angle);
  const cos = Math.cos(pose.angle);
  const stride = pose.phase === null ? null : pose.phase * 2 * Math.PI;
  const under = new PixelGrid();
  const over = new PixelGrid();
  const lean = leanOf(pose.pose);
  const placed = (x: number, y: number): readonly [number, number] =>
    lean ? [x + rnd(lean.reach * sin * leanAt(y)), y + pose.bob + rnd(lean.drop * leanAt(y))] : [x + (y < WAIST ? pose.sway : 0), y + pose.bob];
  return {
    ...pose,
    look,
    colours,
    worn: look.outfit ? wornOf(look.outfit, colours) : null,
    sin,
    cos,
    swing: stride === null ? 0 : Math.sin(stride),
    rise: stride === null ? 0 : Math.cos(stride),
    seated: pose.pose.startsWith('sit'),
    shoulder: look.sex === 'm' ? 5 : 4.6,
    order: sin > 0 ? [1, -1] : [-1, 1],
    under,
    over,
    placed,
    upper: (x, y, colour) => {
      const [px, py] = placed(x, y);
      under.px(px, py, colour);
    },
    above: (x, y, colour) => over.px(x + pose.sway, y, colour),
  };
}
