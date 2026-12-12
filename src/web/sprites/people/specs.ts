/**
 * Frame specs for every animation: where the head, neck and hip go, what each arm does, the feet,
 * and props. The bodies (bodies.ts) and the anchor tables (anchors.ts) are both generated from
 * these, so the art and the contract cannot drift apart.
 *
 * Arms are named by depth, not side: `near` is the arm on the visible side of the body (screen-left
 * in se, screen-right in ne), `far` the other one. In se the near arm is drawn in front of the torso
 * (and repeated in the -front layer); in ne both arms are behind the back unless `nearFront` is set
 * (a hand at the visible ear).
 */
import type { AnimId } from './anims';
import type { ArmName } from './arms';
import { add, HEAD_REST, HIP_REST, NECK_OFFSET, type Pt, type View } from './kit';
import type { Foot } from './legs';
import type { PropName } from './props';

export interface PropSpec {
  readonly name: PropName;
  readonly hand: 'near' | 'far';
  /** Drawn in front of the torso (se) / in the -front layer. Default true. */
  readonly front?: boolean;
}

export interface FrameSpec {
  readonly head: Pt;
  readonly neck: Pt;
  readonly hip: Pt;
  readonly near: ArmName;
  readonly far: ArmName;
  readonly feet?: readonly [left: Foot, right: Foot];
  readonly seated?: boolean;
  readonly props?: readonly PropSpec[];
  /** ne only: draw the near arm in front of the head (hand at the visible ear). */
  readonly nearFront?: boolean;
  /** The head rests on the arms (asleep): the arms never go over it. */
  readonly headDown?: boolean;
}

interface Opts {
  /** Neck (and so torso + arms) offset from rest. */
  readonly n?: Pt;
  /** Extra head offset on top of the neck offset (sway, nod, bow). */
  readonly h?: Pt;
  /** Hip offset from rest. */
  readonly hip?: Pt;
  readonly near?: ArmName;
  readonly far?: ArmName;
  readonly feet?: readonly [Foot, Foot];
  readonly seated?: boolean;
  readonly props?: readonly PropSpec[];
  readonly nearFront?: boolean;
  readonly headDown?: boolean;
}

const REST_NECK = add(HEAD_REST, NECK_OFFSET);

export function frame(o: Opts = {}): FrameSpec {
  const neck = add(REST_NECK, o.n ?? [0, 0]);
  const head = add(add(neck, [-NECK_OFFSET[0], -NECK_OFFSET[1]]), o.h ?? [0, 0]);
  return {
    head,
    neck,
    hip: add(HIP_REST, o.hip ?? [0, 0]),
    near: o.near ?? 'rest',
    far: o.far ?? 'rest',
    feet: o.feet,
    seated: o.seated,
    props: o.props,
    nearFront: o.nearFront,
    headDown: o.headDown,
  };
}

const sit = (o: Opts = {}): FrameSpec => frame({ ...o, seated: true });
const near = (name: PropName, front = true): PropSpec => ({ name, hand: 'near', front });
const far = (name: PropName): PropSpec => ({ name, hand: 'far', front: false });

/** Walk / carry: contact, squash (body down 1, head down 2), passing, up, then the other foot. */
function walk(view: View, carry: boolean): FrameSpec[] {
  const A: [Foot, Foot] = [{ drop: 1 }, { lift: 1 }];
  const B: [Foot, Foot] = [{ lift: 1 }, { drop: 1 }];
  const passA: [Foot, Foot] = [{}, { lift: 2 }];
  const passB: [Foot, Foot] = [{ lift: 2 }, {}];
  const box = carry ? { props: [view === 'se' ? near('box') : near('box', false)] } : {};
  const swing = (n: ArmName, f: ArmName): Opts => (carry ? { near: 'hold', far: 'hold', ...box } : { near: n, far: f });
  // in se the near (left) arm swings forward when the left foot is back, and the reverse
  const a = view === 'se' ? swing('out', 'in') : swing('in', 'out');
  const b = view === 'se' ? swing('in', 'short') : swing('short', 'in');
  const rest = swing('rest', 'rest');
  return [
    frame({ ...a, feet: A }),
    frame({ ...a, feet: A, n: [0, 1], h: [0, 1], hip: [0, 1] }),
    frame({ ...rest, feet: passA }),
    frame({ ...rest, feet: passA, n: [0, -1], hip: [0, -1] }),
    frame({ ...b, feet: B }),
    frame({ ...b, feet: B, n: [0, 1], h: [0, 1], hip: [0, 1] }),
    frame({ ...rest, feet: passB }),
    frame({ ...rest, feet: passB, n: [0, -1], hip: [0, -1] }),
  ];
}

/** Breathe out (shoulders and head down 1), sway the head toward the face, breathe in, sway back. */
const idle = (): FrameSpec[] => [frame(), frame({ n: [0, 1] }), frame({ n: [0, 1], h: [1, 0] }), frame({ h: [1, 0] })];

function typing(view: View, seated: boolean): FrameSpec[] {
  const f = seated ? sit : frame;
  if (view === 'ne') {
    return [f({ near: 'elbow', far: 'elbowDown' }), f({ near: 'elbowDown', far: 'elbowDown' }), f({ near: 'elbowDown', far: 'elbow' }), f({ near: 'elbowDown', far: 'elbowDown' })];
  }
  return [
    f({ near: 'type', far: 'typeFarDown' }),
    f({ near: 'typeDown', far: 'typeFarDown' }),
    f({ near: 'typeDown', far: 'typeFar' }),
    f({ near: 'typeDown', far: 'typeFarDown' }),
  ];
}

/** A gesture made with the arm on the facing side: far in se, near in ne. */
function outward(view: View, arms: readonly ArmName[], o: (i: number) => Opts = () => ({})): FrameSpec[] {
  return arms.map((a, i) => frame({ ...o(i), ...(view === 'se' ? { far: a } : { near: a }) }));
}

/** A hand brought to the face: the near arm in se (over the face); from behind, only the elbow. */
function toFace(view: View, arms: readonly ArmName[], o: (i: number) => Opts = () => ({})): FrameSpec[] {
  return arms.map((a, i) => (view === 'se' ? frame({ ...o(i), near: a }) : frame({ ...o(i), near: 'elbowUp', props: undefined })));
}

const SPECS: Readonly<Record<AnimId, (view: View) => FrameSpec[]>> = {
  idle,
  walk: (v) => walk(v, false),
  'carry-box': (v) => walk(v, true),
  sit: (v) => [sit({ near: v === 'se' ? 'lap' : 'rest' }), sit({ near: v === 'se' ? 'lap' : 'rest', n: [0, 1] })],
  'sit-type': (v) => typing(v, true),
  'stand-type': (v) => typing(v, false),
  read: (v) => (v === 'se' ? [frame({ near: 'hold', props: [near('folder')] }), frame({ near: 'hold', props: [near('folderTurn')] })] : [frame({ near: 'elbow', far: 'elbow' }), frame({ near: 'elbowDown', far: 'elbow' })]),
  'write-board': (v) => outward(v, ['reachUp', 'reachUp2', 'reachUp3'], () => ({ props: [v === 'se' ? far('marker') : near('marker')] })),
  point: (v) => outward(v, ['point', 'point2']),
  phone: (v) => [0, 1].map((i) => frame({ near: 'phone', props: [near('phone')], nearFront: true, h: [0, i] })),
  drink: (v) => toFace(v, ['drinkLow', 'drink', 'drink'], () => ({ props: [near('mug')] })),
  eat: (v) => toFace(v, ['drinkLow', 'eat', 'eat'], () => ({ seated: true, props: [near('sandwich')] })),
  stretch: () => [frame({ near: 'up2', far: 'up2' }), frame({ near: 'raise', far: 'raise', n: [0, -1], hip: [0, -1] }), frame({ near: 'raise2', far: 'raise2', n: [0, -1], hip: [0, -1] })],
  wave: (v) => outward(v, ['raise', 'raise2']),
  cheer: () => [
    frame({ near: 'up2', far: 'up2', n: [0, 1], hip: [0, 1] }),
    frame({ near: 'up', far: 'up', n: [0, -2], hip: [0, -2], feet: [{ lift: 2 }, { lift: 2 }] }),
    frame({ near: 'up', far: 'up' }),
  ],
  facepalm: (v) => toFace(v, ['chin', 'facepalm'], (i) => ({ h: [0, i] })),
  think: (v) => toFace(v, ['chin', 'chin'], (i) => ({ h: [i, 0] })),
  'hold-paper': (v) => (v === 'se' ? [frame({ near: 'holdHigh', props: [near('paper')] }), frame({ near: 'holdHigh', props: [near('paperUp')] })] : [frame({ near: 'elbow', far: 'elbow' }), frame({ near: 'elbow', far: 'elbowDown' })]),
  'raise-hand': (v) => outward(v, ['raise', 'raise2']),
  'sit-raise-hand': (v) => outward(v, ['raise', 'raise2'], () => ({ seated: true })),
  'sit-talk': (v) => (v === 'se' ? [sit({ near: 'talk' }), sit({ near: 'talk2' })] : [sit({ near: 'out' }), sit({ near: 'rest' })]),
  'sit-read': (v) => (v === 'se' ? [sit({ near: 'hold', props: [near('book')] }), sit({ near: 'hold', props: [near('bookTurn')] })] : [sit({ near: 'elbow', far: 'elbow' }), sit({ near: 'elbowDown', far: 'elbow' })]),
  'sit-phone': () => [0, 1].map((i) => sit({ near: 'phone', props: [near('phone')], nearFront: true, h: [0, i] })),
  'sit-drink': (v) => toFace(v, ['drinkLow', 'drink', 'drinkLow'], () => ({ seated: true, props: [near('mug')] })),
  'read-book': (v) => (v === 'se' ? [frame({ near: 'hold', props: [near('book')] }), frame({ near: 'hold', props: [near('bookTurn')] })] : [frame({ near: 'elbow', far: 'elbow' }), frame({ near: 'elbowDown', far: 'elbow' })]),
  'sit-sleep': (v) => [0, 1].map((i) => sit({ near: 'fold', far: 'fold', headDown: true, h: v === 'se' ? [1, 5 + i] : [0, 3 + i] })),
  pingpong: (v) => outward(v, ['swingBack', 'swingMid', 'swingFwd'], () => ({ n: [0, 1], hip: [0, 1], props: [v === 'se' ? far('paddle') : near('paddle')] })),
  talk: (v) => (v === 'se' ? [frame({ near: 'talk' }), frame({ near: 'talk2' })] : [frame({ near: 'out' }), frame({ near: 'rest' })]),
  nod: () => [frame(), frame({ h: [0, 1] })],
  bow: () => [frame(), frame({ n: [0, 1], h: [1, 2] })],
  'hand-give': (v) => outward(v, ['forwardHalf', 'forward', 'forward'], () => ({ props: [v === 'se' ? far('card') : near('card')] })),
  'hand-receive': (v) => outward(v, ['forwardHalf', 'forward', 'forward'], (i) => ({ props: i === 2 ? [v === 'se' ? far('card') : near('card')] : [] })),
  'high-five': (v) => outward(v, ['up2', 'reachUp', 'reachUp']),
};

export function specsFor(anim: AnimId, view: View): FrameSpec[] {
  return SPECS[anim](view);
}
