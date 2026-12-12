import type { SpriteSet } from '../format';
import { bodySprite, flatten, type BodyOut } from './build';
import type { Pt, View } from './kit';
import { arm, block, outlined } from './limb';
import { PERSON_PALETTE } from './palette';
import { avg, poseFrame, side, type Part } from './pose';

/**
 * Pair animations (average build): hand-give + hand-receive, and high-five.
 *
 * HOW THEY LINE UP. Two people face each other on adjacent tiles:
 *   arrangement A: a `se` sprite on tile (x, y) and the partner's `ne` sprite MIRRORED (= nw) on
 *                  tile (x + 1, y), i.e. drawn 16 px right and 8 px lower on screen;
 *   arrangement B: a `se` sprite MIRRORED (= sw) on (x, y) and a `ne` sprite on (x, y + 1).
 * Both play the same frame index at the same time (start them together; the anims are `once`).
 * The meeting point is half a tile between them at a world height h above the floor. In the
 * UNMIRRORED frames it is at
 *   se: (20, 43 - h)      ne: (19, 35 - h)
 * (arrangement B swaps 19/20 because a mirror maps pixel x to 23 - x, so every prop spans
 * columns 19-21 / 18-20 and still meets within one pixel). The handover uses h = 15 (se (20, 28),
 * ne (19, 20)); the high-five h = 31 (se (20, 12), ne (19, 4)). On frames 0-1 the paper at the meeting
 * point is drawn by the `ne` sprite whatever its role (the ne partner always stands on the lower
 * tile, in front, so nothing covers it); on frame 2 the receiver holds it close. It is never doubled. PAIR_POINT in anchors.ts holds
 * the same numbers.
 */

const PAPER = ['aab', 'acb', 'aab'];
const paper = (x: number, y: number): Part => side(outlined(block(PAPER, x, y)));
/** The paper at the meeting point is drawn by the `ne` partner (always the one in front, on the lower tile). */
const MEET_PAPER = paper(18, 16);
const reach = (hand: Pt, elbow: Pt, extra: ReadonlyArray<readonly [number, number, string]> = []): Part =>
  side(arm({ pts: [[17, 16], elbow, [hand[0], hand[1] + 1]], hand, extra, open: [[16, 16]] }));

function give(view: View): BodyOut {
  const name = avg('hand-give', view);
  const se = view === 'se';
  const hand: Pt = se ? [19, 27] : [18, 19];
  const elbow: Pt = se ? [19, 21] : [19, 18];
  const frames = [
    poseFrame(name, 0, view, [reach([hand[0] - 1, hand[1]], elbow), ...(se ? [] : [MEET_PAPER])], { hang: 'L' }),
    poseFrame(name, 1, view, [reach(hand, elbow), ...(se ? [] : [MEET_PAPER])], { hang: 'L' }),
    poseFrame(name, 2, view, [], { hang: 'LR' }),
  ];
  return bodySprite(name, 4, `Hand over, giver (${view}): reach out with the paper, hold at the meeting point, let go.`, frames);
}

function receive(view: View): BodyOut {
  const name = avg('hand-receive', view);
  const se = view === 'se';
  const meet: Pt = se ? [19, 27] : [18, 19];
  const elbow: Pt = se ? [19, 21] : [19, 18];
  const frames = [
    poseFrame(name, 0, view, [reach([meet[0] - 1, meet[1] - 2], [19, 20]), ...(se ? [] : [MEET_PAPER])], { hang: 'L' }),
    poseFrame(name, 1, view, [reach(meet, elbow), ...(se ? [] : [MEET_PAPER])], { hang: 'L' }),
    poseFrame(name, 2, view, [reach([17, 20], [19, 21]), paper(17, 17)], { hang: 'L' }),
  ];
  return bodySprite(name, 4, `Hand over, receiver (${view}): reach, take it at the meeting point, hold it close.`, frames);
}

function highFive(view: View): BodyOut {
  const name = avg('high-five', view);
  const se = view === 'se';
  const palms: readonly Pt[] = se ? [[19, 8], [19, 11], [20, 15]] : [[19, 6], [18, 3], [20, 9]];
  const frames = palms.map((p, f) => poseFrame(name, f, view, [reach(p, se ? [20, 15] : [20, 12], [[p[0], p[1] - 1, 'S'], [p[0] + 1, p[1] - 1, 'S']])], { hang: 'L' }));
  return bodySprite(name, 6, `High-five (${view}): wind up, palms meet, follow through.`, frames);
}

export const PEOPLE_POSES_PAIR: SpriteSet = {
  title: 'People: pair animations (average build)',
  palette: PERSON_PALETTE,
  sprites: flatten((['se', 'ne'] as const).flatMap((v) => [give(v), receive(v), highFive(v)])),
};
