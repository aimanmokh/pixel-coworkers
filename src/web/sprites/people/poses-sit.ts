import type { SpriteSet } from '../format';
import { bodySprite, flatten, type BodyOut } from './build';
import type { Pt, View } from './kit';
import { arm, block, outlined } from './limb';
import { PERSON_PALETTE } from './palette';
import { avg, front, poseFrame, side, type Part } from './pose';

/**
 * Average-build seated poses, se and ne: eat, raise hand (needs you, seated), talk, sleep at the
 * desk. The seat part never moves; only the head (anchor table) and the arms do.
 * Seated shoulder pixels: screen-left (5, 24), screen-right (17, 24).
 */

const SANDWICH = ['mmn', 'KKL', 'mmn'];
const BITTEN = ['.mn', 'KKL', 'mmn'];

function eat(view: View): BodyOut {
  const name = avg('eat', view);
  const se = view === 'se';
  const steps: ReadonlyArray<{ hand: Pt; food: Pt; bite: boolean }> = se
    ? [
        { hand: [17, 28], food: [15, 26], bite: false },
        { hand: [16, 21], food: [13, 19], bite: false },
        { hand: [17, 25], food: [15, 23], bite: true },
      ]
    : [
        { hand: [19, 27], food: [19, 24], bite: false },
        { hand: [18, 21], food: [18, 18], bite: false },
        { hand: [19, 25], food: [19, 22], bite: true },
      ];
  const frames = steps.map((s, f) => {
    const a = arm({ pts: [[17, 24], [19, 28], [s.hand[0] + 1, s.hand[1] + 1]], hand: s.hand, open: [[16, 24]] });
    const food = outlined(block(s.bite ? BITTEN : SANDWICH, s.food[0], s.food[1]));
    return poseFrame(name, f, view, [front(a), front(food)], { seated: true, hang: 'L' });
  });
  return bodySprite(name, 4, `Eat at the table (${view}, seated): sandwich up, bite, chew.`, frames);
}

function sitRaiseHand(view: View): BodyOut {
  const name = avg('sit-raise-hand', view);
  const x = view === 'se' ? 18 : 19;
  const frames = [0, 1].map((f) => {
    const hand: Pt = [x + f, 10];
    const a = arm({ pts: [[17, 24], [x, 18], [hand[0], 13]], hand, extra: [[hand[0], 9, 'S'], [hand[0] + 1, 9, 'S']], open: [[16, 24]] });
    return poseFrame(name, f, view, [side(a)], { seated: true, hang: 'L' });
  });
  return bodySprite(name, 4, `Raise hand seated, needs you (${view}): palm high, waves 1 px; the seat never moves.`, frames);
}

function sitTalk(view: View): BodyOut {
  const name = avg('sit-talk', view);
  const frames = [
    poseFrame(name, 0, view, [side(arm({ pts: [[17, 24], [18, 29], [20, 29]], hand: [20, 28], extra: [[22, 28, 'S']], open: [[16, 24]] }))], { seated: true, hang: 'L' }),
    poseFrame(name, 1, view, [side(arm({ pts: [[17, 24], [19, 29], [20, 25]], hand: [20, 23], extra: [[20, 22, 'S'], [21, 22, 'S']], open: [[16, 24]] }))], { seated: true, hang: 'L' }),
  ];
  return bodySprite(name, 3, `Talk seated (${view}): open palm, then the hand comes up.`, frames);
}

function sitSleep(view: View): BodyOut {
  const name = avg('sit-sleep', view);
  const frames = [0, 1].map((f) => {
    const parts: Part[] =
      view === 'se'
        ? [
            front(arm({ pts: [[5, 24 + f], [6, 27], [17, 27]], hand: [18, 27], open: [[7, 24 + f]] })),
            front(arm({ pts: [[17, 24 + f], [20, 25], [9, 25]], hand: [7, 25] })),
          ]
        : [
            side(arm({ pts: [[5, 24 + f], [4, 27], [8, 27]], hand: null, open: [[7, 24 + f]] })),
            side(arm({ pts: [[17, 24 + f], [20, 26], [21, 24]], hand: [20, 22] })),
          ];
    return poseFrame(name, f, view, parts, { seated: true, hang: '' });
  });
  return bodySprite(name, 1, `Asleep at the desk (${view}): head down on the folded arms, shoulders breathe. Face 'asleep'; Zz drawn in code.`, frames);
}

export const PEOPLE_POSES_SIT: SpriteSet = {
  title: 'People: seated poses (average build)',
  palette: PERSON_PALETTE,
  sprites: flatten((['se', 'ne'] as const).flatMap((v) => [eat(v), sitRaiseHand(v), sitTalk(v), sitSleep(v)])),
};
