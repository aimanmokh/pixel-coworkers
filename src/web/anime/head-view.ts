import type { LookColours } from './palette';
import { hairStyle } from './hair/registry';
import type { HairStyle } from './hair/style';
import { PixelGrid, wrap } from './pixels';
import type { AnimeLook, AnimeMood, AnimeMouth } from './types';

/** What the head is doing, with the angle it faces already worked out. */
export interface HeadPose {
  /** Where the head faces, in radians: body angle plus turn. */
  readonly angle: number;
  readonly glance: -1 | 0 | 1 | null;
  readonly blink: boolean;
  readonly mood: AnimeMood | null;
  readonly mouth: AnimeMouth;
  /** Rows the head sits lower than the model's rest height. */
  readonly drop: number;
  /** Swing of a ponytail, in radians through the walk. */
  readonly swing: number;
  /** Where the loose ends of hair are: columns aside, rows up. */
  readonly hairSway: number;
  readonly hairLift: number;
  /** The same for a scarf's loose end. */
  readonly clothSway: number;
}

/** Everything the parts of the head share while one is drawn. */
export interface HeadView extends HeadPose {
  readonly look: AnimeLook;
  readonly colours: LookColours;
  readonly style: HairStyle;
  /** The hair's four colours, or the skin's for a shaved head. */
  readonly hair: LookColours['hair'];
  readonly seed: number;
  readonly sin: number;
  readonly cos: number;
  /** 1 when it faces the right of the screen, else -1. */
  readonly dir: 1 | -1;
  /** Seen from the side: the hand-placed profile is used. */
  readonly profile: boolean;
  /** Facing away: no face, perhaps an edge of cheek. */
  readonly away: boolean;
  readonly front: PixelGrid;
  /** What hangs behind the neck and body. */
  readonly behind: PixelGrid;
  /** The head without its loose hair, for what shows when the hair swings away. */
  readonly under: PixelGrid;
  /** 1 where the front is loose hair. */
  readonly loose: Uint8Array;
  /** Paint on the head at a model position, moved with the head. */
  paint(x: number, y: number, colour: number): void;
  /** A run of one row. */
  row(y: number, from: number, to: number, colour: number): void;
  /** The same as paint, with x given as if the head faced right. */
  facing(x: number, y: number, colour: number): void;
  /** Paint hair that may swing; with x as given, and as if facing right. */
  strand(x: number, y: number, colour: number): void;
  strandFacing(x: number, y: number, colour: number): void;
  /** Hang something behind the head and body (a ponytail seen from the front): shows only where nothing covers it. */
  hang(x: number, y: number, colour: number): void;
}

export function headView(look: AnimeLook, colours: LookColours, pose: HeadPose): HeadView {
  const angle = wrap(pose.angle);
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const profile = Math.abs(sin) > 0.86 && cos > -0.3;
  const front = new PixelGrid();
  const behind = new PixelGrid();
  const style = hairStyle(look.hair);
  const under = new PixelGrid();
  const loose = new Uint8Array(front.data.length);
  const { drop } = pose;
  const dir = sin > 0 ? 1 : -1;
  const paint = (x: number, y: number, colour: number): void => {
    front.px(x, y + drop, colour);
    under.px(x, y + drop, colour);
    mark(x, y, 0);
  };
  const mark = (x: number, y: number, on: 0 | 1): void => {
    const i = front.index(x, y + drop);
    if (i >= 0) loose[i] = on;
  };
  const strand = (x: number, y: number, colour: number): void => {
    front.px(x, y + drop, colour);
    mark(x, y, 1);
  };
  return {
    ...pose,
    angle,
    look,
    colours,
    style,
    hair: style.shade === 'skin' ? colours.scalp : colours.hair,
    seed: look.seed ?? 0,
    sin,
    cos,
    dir,
    profile,
    away: !profile && cos < -0.2,
    front,
    behind,
    under,
    loose,
    paint,
    row: (y, from, to, colour) => {
      for (let x = from; x <= to; x++) paint(x, y, colour);
    },
    strand,
    strandFacing: (x, y, colour) => strand(dir > 0 ? x : 13 - x, y, colour),
    facing: (x, y, colour) => paint(dir > 0 ? x : 13 - x, y, colour),
    hang: (x, y, colour) => {
      if (behind.at(x, y + drop) === 0) behind.px(x, y + drop, colour);
    },
  };
}
