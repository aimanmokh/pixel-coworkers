import type { SpriteSet } from '../format';
import { neckAt } from './anchors';
import { TYPE_NE_L, TYPE_NE_R, TYPE_SE_L, TYPE_SE_R } from './bodies-sit';
import { bodySprite, flatten, type BodyOut, type FrameSpec } from './build';
import { at, GEO, move, type Pt, type Stamp, type View } from './kit';
import { arm, block, outlined } from './limb';
import { feetShadow, stanceLegs, walkLegs } from './legs';
import { PERSON_PALETTE } from './palette';
import { avg, back, front, poseFrame, side, type Part } from './pose';

/**
 * Average-build poses with a hand at the face or a prop: phone, drink, think, facepalm, read
 * (folder), hold paper, write on board, stand-type, carry box (walk), ping-pong swing.
 * Props use fixed furni colours: paper a/c, folder y, phone k/l + D screen, mug a/b + v band,
 * cardboard m/n/q, marker k, paddle v/w + q handle.
 */

const prop = (rows: readonly string[], x: number, y: number): Stamp => outlined(block(rows, x, y));

const PHONE = ['kD', 'kl', 'kl', 'll'];
const MUG = ['aab', 'vvw', 'aab'];
const PAPER = ['aaaa', 'acca', 'aaaa', 'acca', 'aaab'];
const FOLDER_OPEN: readonly [readonly string[], readonly string[]] = [
  ['yaacoaacy', 'yacaoacay', 'yaacoaacy', 'yyyyyyyyy'],
  ['yaacoaWay', 'yacaoaWby', 'yaacoabby', 'yyyyyyyyy'],
];
const BOX = ['mmmmmmmmmm', 'mmmmmxmmmm', 'nnnnnxnnnq', 'nnnnnnnnnq', 'nnnnnnnnnq', 'qqqqqqqqqq'];
const BOX_NE = ['mmmmmmmmmmmmmmm', 'mmmmmmmxmmmmmmm', 'nnnnnnnxnnnnnnq', 'nnnnnnnnnnnnnnq', 'nnnnnnnnnnnnnnq', 'qqqqqqqqqqqqqqq'];
const PADDLE = ['.vv.', 'vvvw', 'vvww', '.ww.', '..q.', '..q.'];

function phone(view: View): BodyOut {
  const name = avg('phone', view);
  const frames = [0, 1].map((f) => {
    if (view === 'se') {
      const parts: Part[] = [
        front(arm({ pts: [[5, 16], [3, 19], [4, 13]], hand: [5, 11], open: [[7, 16]] })),
        front(prop(PHONE, 6, 8)),
      ];
      if (f === 1) parts.push(side(arm({ pts: [[17, 16], [18, 21], [20, 20]], hand: [20, 19], open: [[16, 16]] })));
      return poseFrame(name, f, view, parts, { hang: f === 1 ? '' : 'R' });
    }
    const parts: Part[] = [front(arm({ pts: [[17, 16], [20, 19], [19, 13]], hand: [18, 11], open: [[16, 16]] })), front(prop(['lk', 'lk', 'lk', 'll'], 17, 8))];
    if (f === 1) parts.push(side(arm({ pts: [[5, 16], [4, 21], [2, 20]], hand: [1, 19], open: [[7, 16]] })));
    return poseFrame(name, f, view, parts, { hang: f === 1 ? '' : 'L' });
  });
  return bodySprite(name, 3, `Phone call (${view}): phone at the ear, the free hand gestures on frame 1. Front layer over the head.`, frames);
}

function drink(view: View): BodyOut {
  const name = avg('drink', view);
  const frames = [0, 1, 2].map((f) => {
    if (view === 'se') {
      const atMouth = f > 0;
      const hand: Pt = atMouth ? [16, 13] : [16, 19];
      const mug = atMouth ? prop(f === 1 ? MUG : ['aab', 'vvw', 'aaab'], 13, 11) : prop(MUG, 13, 18);
      return poseFrame(name, f, view, [front(arm({ pts: [[17, 16], [19, 20], [hand[0] + 1, hand[1] + 2]], hand, open: [[16, 16]] })), front(mug)], { hang: 'L' });
    }
    const hand: Pt = f > 0 ? [18, 12] : [19, 18];
    const mug = f > 0 ? prop(['ba', 'wv', 'ba'], 17, 9) : prop(MUG, 20, 16);
    return poseFrame(name, f, view, [front(arm({ pts: [[17, 16], [20, 20], [hand[0] + 1, hand[1] + 2]], hand, open: [[16, 16]] })), front(mug)], { hang: 'L' });
  });
  return bodySprite(name, 4, `Drink (${view}): hold the mug, sip, sip.`, frames);
}

function think(view: View): BodyOut {
  const name = avg('think', view);
  const frames = [0, 1].map((f) => {
    if (view === 'se') {
      return poseFrame(
        name,
        f,
        view,
        [
          front(arm({ pts: [[5, 16], [6, 20], [14, 21]], hand: [16, 20], open: [[7, 16]] })),
          front(arm({ pts: [[17, 16], [18, 20], [16, 16]], hand: [14, 14], extra: f === 1 ? [[13, 13, 'S']] : [[14, 13, 'S']], open: [[16, 16]] })),
        ],
        { hang: '' },
      );
    }
    return poseFrame(
      name,
      f,
      view,
      [side(arm({ pts: [[17, 16], [19, 20], [18, 16]], hand: [17, 14 - f], open: [[16, 16]] })), back(arm({ pts: [[5, 16], [5, 20], [9, 21]], hand: null, open: [[7, 16]] }))],
      { hang: '' },
    );
  });
  return bodySprite(name, 2, `Think (${view}): hand on the chin, the other arm folded under the elbow; a finger taps.`, frames);
}

function facepalm(view: View): BodyOut {
  const name = avg('facepalm', view);
  const frames = [0, 1].map((f) => {
    if (view === 'se') {
      const a =
        f === 0
          ? arm({ pts: [[17, 16], [19, 20], [17, 18]], hand: [16, 16], open: [[16, 16]] })
          : arm({ pts: [[17, 16], [19, 19], [17, 14]], hand: [14, 10], extra: [[12, 10, 'S'], [13, 10, 'S'], [13, 11, 'S'], [16, 12, 'Y'], [16, 13, 'Y']], open: [[16, 16]] });
      return poseFrame(name, f, view, [front(a)], { hang: 'L' });
    }
    const a = f === 0 ? arm({ pts: [[17, 16], [20, 20], [18, 17]], hand: [17, 15], open: [[16, 16]] }) : arm({ pts: [[17, 16], [20, 19], [18, 14]], hand: [17, 11], open: [[16, 16]] });
    return poseFrame(name, f, view, [front(a)], { hang: 'L' });
  });
  return bodySprite(name, 3, `Facepalm (${view}): the hand comes up (off the face on frame 0), then covers the eyes as the head drops 1 px.`, frames);
}

function read(view: View): BodyOut {
  const name = avg('read', view);
  const frames = [0, 1].map((f) => {
    if (view === 'se') {
      return poseFrame(
        name,
        f,
        view,
        [
          front(prop(FOLDER_OPEN[f]!, 9, 19)),
          front(arm({ pts: [[5, 16], [6, 21], [8, 22]], hand: [8, 21], open: [[7, 16]] })),
          side(arm({ pts: [[17, 16], [18, 21], [18, 22]], hand: [18, 21], open: [[16, 16]] })),
        ],
        { hang: '' },
      );
    }
    return poseFrame(
      name,
      f,
      view,
      [back(prop(f === 0 ? ['yyy', 'aac', 'aac'] : ['yyy', 'aWc', 'abc'], 18, 16)), side(arm({ pts: [[5, 16], [5, 21], [7, 21]], hand: null, open: [[7, 16]] })), side(arm({ pts: [[17, 16], [18, 21], [16, 21]], hand: null, open: [[16, 16]] }))],
      { hang: '' },
    );
  });
  return bodySprite(name, 3, `Read a folder (${view}): open folder held at the chest, a page turns on frame 1.`, frames);
}

function holdPaper(view: View): BodyOut {
  const name = avg('hold-paper', view);
  const frames = [0, 1].map((f) => {
    const p: Pt = view === 'se' ? [19, 12 + f] : [19, 10 + f];
    return poseFrame(name, f, view, [side(prop(PAPER, p[0], p[1])), side(arm({ pts: [[17, 16], [19, 20], [18, p[1] + 5]], hand: [18, p[1] + 3], open: [[16, 16]] }))], { hang: 'L' });
  });
  return bodySprite(name, 2, `Hold up a paper / report (${view}): sheet out to the side at head height, bobs 1 px.`, frames);
}

function writeBoard(view: View): BodyOut {
  const name = avg('write-board', view);
  const hands: readonly Pt[] = view === 'se' ? [[20, 9], [21, 9], [21, 10]] : [[19, 6], [20, 6], [20, 7]];
  const frames = hands.map((hand, f) => {
    const elbow: Pt = view === 'se' ? [20, 15] : [19, 12];
    const marker: Stamp = outlined([[hand[0] + 1, hand[1] - 1, 'k'], [hand[0] + 2, hand[1] - 2, 'l']]);
    return poseFrame(name, f, view, [side(arm({ pts: [[17, 16], elbow, [hand[0], hand[1] + 2]], hand, open: [[16, 16]] })), side(marker)], { hang: 'L' });
  });
  return bodySprite(name, 4, `Write on a board / point at a plan (${view}): reach, write, write (marker in hand).`, frames);
}

function standType(view: View): BodyOut {
  const name = avg('stand-type', view);
  const g = GEO.average;
  const frames = [0, 1].map((f): FrameSpec => {
    const [nx, ny] = neckAt(name, f);
    const o = (f + 1) % 2;
    const la = at((view === 'se' ? TYPE_SE_L : TYPE_NE_L)[f]!, g.armL + nx - 12, ny + 2);
    const ra = at((view === 'se' ? TYPE_SE_R : TYPE_NE_R)[o]!, g.armR + nx - 12, ny + 2);
    return poseFrame(name, f, view, view === 'se' ? [front(la), side(ra)] : [side(la), side(ra)], { hang: '' });
  });
  return bodySprite(name, 6, `Type standing (${view}): at a standing desk or a colleague's keyboard; hands alternate.`, frames);
}

function carryBox(view: View): BodyOut {
  const name = avg('carry-box', view);
  const frames = [0, 1, 2, 3].map((f) => {
    const [, ny] = neckAt(name, f);
    const dy = ny - 15;
    const parts: Part[] =
      view === 'se'
        ? [
            front(move(prop(BOX, 9, 18), 0, dy)),
            front(move(arm({ pts: [[5, 16], [6, 20], [8, 21]], hand: [8, 21], open: [[7, 16]] }), 0, dy)),
            side(move(arm({ pts: [[17, 16], [19, 20], [19, 21]], hand: [19, 21], open: [[16, 16]] }), 0, dy)),
          ]
        : [
            back(move(prop(BOX_NE, 4, 10), 0, dy)),
            side(move(arm({ pts: [[5, 16], [5, 20], [6, 20]], hand: null, open: [[7, 16]] }), 0, dy)),
            side(move(arm({ pts: [[17, 16], [18, 20], [17, 20]], hand: null, open: [[16, 16]] }), 0, dy)),
          ];
    return poseFrame(name, f, view, parts, { hang: '', legs: walkLegs('average', view, f), shadow: feetShadow('average', f) });
  });
  return bodySprite(name, 8, `Carry a box (${view}, walk cycle): the box stays in view in ne (held high, its top and sides show).`, frames);
}

function pingpong(view: View): BodyOut {
  const name = avg('pingpong', view);
  const se = view === 'se';
  const swings: ReadonlyArray<{ elbow: Pt; hand: Pt; paddle: Pt; z: 'side' | 'front' | 'back' }> = se
    ? [
        { elbow: [19, 20], hand: [20, 22], paddle: [20, 16], z: 'side' },
        { elbow: [20, 17], hand: [21, 15], paddle: [20, 9], z: 'side' },
        { elbow: [16, 19], hand: [13, 17], paddle: [11, 11], z: 'front' },
      ]
    : [
        { elbow: [19, 20], hand: [20, 22], paddle: [20, 16], z: 'side' },
        { elbow: [20, 16], hand: [21, 13], paddle: [20, 7], z: 'side' },
        { elbow: [16, 19], hand: [8, 16], paddle: [3, 10], z: 'back' },
      ];
  const frames = swings.map((s, f) => {
    const [, ny] = neckAt(name, f);
    const dy = ny - 15;
    const a = move(arm({ pts: [[17, 16], s.elbow, [s.hand[0], s.hand[1] + 1]], hand: s.hand, open: [[16, 16]] }), 0, dy);
    const pd = move(prop(PADDLE, s.paddle[0], s.paddle[1]), 0, dy);
    const parts: Part[] = s.z === 'front' ? [front(pd), front(a)] : s.z === 'back' ? [back(pd), back(a)] : [side(pd), side(a)];
    return poseFrame(name, f, view, parts, { hang: 'L', swing: [1, 0], legs: stanceLegs('average', view, 2, 29), shadow: [4, 19] });
  });
  return bodySprite(name, 6, `Ping-pong (${view}): ready crouch, backswing, forehand, follow-through with the paddle.`, frames);
}

export const PEOPLE_POSES_PROPS: SpriteSet = {
  title: 'People: prop and face-hand poses (average build)',
  palette: PERSON_PALETTE,
  sprites: flatten(
    (['se', 'ne'] as const).flatMap((v) => [phone(v), drink(v), think(v), facepalm(v), read(v), holdPaper(v), writeBoard(v), standType(v), carryBox(v), pingpong(v)]),
  ),
};
