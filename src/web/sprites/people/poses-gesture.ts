import type { SpriteSet } from '../format';
import { headAt, neckAt } from './anchors';
import { bodySprite, flatten, type BodyOut, type FrameSpec } from './build';
import { chest, flat, head, hips, legStamp, type Pt, type View } from './kit';
import { arm } from './limb';
import { legPair, standLegs } from './legs';
import { PERSON_PALETTE } from './palette';
import { avg, back, poseFrame, side, type Part } from './pose';
import { hangingArm } from './arms';

/**
 * Average-build gesture poses, se and ne: raise hand (needs you), wave, cheer, stretch, point,
 * talk, nod, bow. Arms are posed with limb.ts so every frame uses the same limb keys.
 * Shoulder pixels at rest: screen-left arm (5, 16), screen-right arm (17, 16).
 */

/** Raised arm on the screen-right side; `x` = column of the forearm, `hand` = palm top-left. */
const raised = (x: number, hand: Pt, dy = 0): Part =>
  side(
    arm({
      pts: [[17, 16 + dy], [x, 10 + dy], [hand[0], hand[1] + 3]],
      hand,
      extra: [[hand[0], hand[1] - 1, 'S'], [hand[0] + 1, hand[1] - 1, 'S']],
      open: [[16, 16 + dy]],
    }),
  );

function raiseHand(view: View): BodyOut {
  const name = avg('raise-hand', view);
  const x = view === 'se' ? 18 : 19;
  const frames = [0, 1].map((f) => poseFrame(name, f, view, [raised(x, [x + f, 2])], { hang: 'L' }));
  return bodySprite(name, 4, `Raise hand, needs you (${view}): the strongest pose; palm high above the head, waves 1 px. Pair with the amber marker at HAND.`, frames);
}

function wave(view: View): BodyOut {
  const name = avg('wave', view);
  const frames = [21, 19].map((hx) =>
    poseFrame(name, hx === 21 ? 0 : 1, view, [side(arm({ pts: [[17, 16], [20, 18], [hx, 12]], hand: [hx, 10], extra: [[hx, 9, 'S'], [hx + 1, 9, 'S']], open: [[16, 16]] }))], { hang: 'L' }),
  );
  return bodySprite(name, 4, `Wave (${view}): forearm up, palm swings 2 px.`, frames);
}

function cheer(view: View): BodyOut {
  const name = avg('cheer', view);
  const { L, R } = legPair('average', view);
  const up = (dy: number): Part[] => [
    side(arm({ pts: [[5, 16 + dy], [3, 11 + dy], [3, 6 + dy]], hand: [2, 4 + dy], open: [[7, 16 + dy]] })),
    side(arm({ pts: [[17, 16 + dy], [20, 11 + dy], [20, 6 + dy]], hand: [20, 4 + dy], open: [[16, 16 + dy]] })),
  ];
  const frames: FrameSpec[] = [
    poseFrame(name, 0, view, [], { legs: standLegs('average', view, 29) }),
    poseFrame(name, 1, view, up(-2), {
      hang: '',
      legs: [legStamp({ xs: flat(L.x, 7), top: 26, w: L.w, shoe: 'high' }, view), legStamp({ xs: flat(R.x, 7), top: 26, w: R.w, shoe: 'low' }, view)],
      shadow: [7, 16],
    }),
    poseFrame(name, 2, view, up(0), { hang: '' }),
  ];
  return bodySprite(name, 6, `Cheer (${view}): squat, jump with both arms up (feet 2 px off the floor), hold.`, frames);
}

function stretch(view: View): BodyOut {
  const name = avg('stretch', view);
  const bent: Part[] = [
    back(arm({ pts: [[5, 16], [2, 13], [4, 8]], hand: [4, 6], open: [[7, 16]] })),
    back(arm({ pts: [[17, 16], [20, 13], [18, 8]], hand: [18, 6], open: [[16, 16]] })),
  ];
  const high = (dx: number): Part[] => [
    back(arm({ pts: [[5, 15], [6, 8], [9 + dx, 3]], hand: [10 + dx, 1], open: [[7, 16]] })),
    back(arm({ pts: [[17, 15], [16, 8], [13 + dx, 3]], hand: [12 + dx, 1], open: [[16, 16]] })),
  ];
  const toes = standLegs('average', view, 27);
  const frames: FrameSpec[] = [
    poseFrame(name, 0, view, bent, { hang: '' }),
    poseFrame(name, 1, view, high(0), { hang: '', legs: toes }),
    poseFrame(name, 2, view, high(1), { hang: '', legs: toes }),
  ];
  return bodySprite(name, 3, `Stretch (${view}): elbows out, then both arms straight up on the toes, sway.`, frames);
}

function point(view: View): BodyOut {
  const name = avg('point', view);
  const frames = [0, 1].map((f) => {
    const hand: Pt = view === 'se' ? [20 + f, 12] : [20, 8 + f];
    const elbow: Pt = view === 'se' ? [19, 17] : [19, 14];
    return poseFrame(name, f, view, [side(arm({ pts: [[17, 16], elbow, [hand[0] - 1, hand[1] + 1]], hand, extra: [[hand[0] + 2, hand[1], 'S']], open: [[16, 16]] }))], { hang: 'L' });
  });
  return bodySprite(name, 3, `Point (${view}): explains at a screen or board, index finger out, taps 1 px.`, frames);
}

function talk(view: View): BodyOut {
  const name = avg('talk', view);
  const frames = [
    poseFrame(name, 0, view, [side(arm({ pts: [[17, 16], [18, 21], [20, 21]], hand: [20, 20], extra: [[22, 20, 'S']], open: [[16, 16]] }))], { hang: 'L' }),
    poseFrame(name, 1, view, [side(arm({ pts: [[17, 16], [19, 21], [20, 17]], hand: [20, 15], extra: [[20, 14, 'S'], [21, 14, 'S']], open: [[16, 16]] }))], { hang: 'L' }),
  ];
  return bodySprite(name, 3, `Talk (${view}): open palm, then the hand comes up; pair with the talking face.`, frames);
}

function nod(view: View): BodyOut {
  const name = avg('nod', view);
  return bodySprite(name, 2, `Listen and nod (${view}): the head alone dips 1 px (neck fixed).`, [poseFrame(name, 0, view, []), poseFrame(name, 1, view, [])]);
}

function bow(view: View): BodyOut {
  const name = avg('bow', view);
  const bowed = (): FrameSpec => {
    const neck = neckAt(name, 1);
    const arms = [hangingArm('average', view, 'L', 0, neck), hangingArm('average', view, 'R', 0, neck)];
    return {
      body: [...standLegs('average', view), hips('average', view), chest('average', view, neck), head(view, headAt(name, 1)), ...arms.map((a) => a.stamp)],
      shadow: [6, 17],
    };
  };
  return bodySprite(name, 2, `Bow (${view}): head and shoulders tip forward and down; plays once and holds.`, [poseFrame(name, 0, view, []), bowed()]);
}

export const PEOPLE_POSES_GESTURE: SpriteSet = {
  title: 'People: gesture poses (average build)',
  palette: PERSON_PALETTE,
  sprites: flatten((['se', 'ne'] as const).flatMap((v) => [raiseHand(v), wave(v), cheer(v), stretch(v), point(v), talk(v), nod(v), bow(v)])),
};
