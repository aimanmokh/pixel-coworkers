import type { SpriteSet } from '../format';
import { bodyName, headAt, neckAt } from './anchors';
import { hangingArm, sortArms } from './arms';
import { bodySprite, flatten, type BodyOut, type FrameSpec } from './build';
import { BUILDS, core, head, VIEWS, type Build, type View } from './kit';
import { feetShadow, standLegs, walkLegs } from './legs';
import { PERSON_PALETTE } from './palette';

/**
 * Core standing bodies for all three builds: idle (breathe, 2f) and walk (4f), se and ne.
 * Bald on purpose; plain top T t, trousers P p, shoes B, forearms Y Z.
 */

function idle(build: Build, view: View): BodyOut {
  const name = bodyName(build, 'idle', view);
  const frame = (f: number): FrameSpec => {
    // breathe is a row operation on the composed frame, so build frame 0 and post-process frame 1
    const neck = neckAt(name, 0);
    const arms = sortArms([hangingArm(build, view, 'L', 0, neck), hangingArm(build, view, 'R', 0, neck)]);
    return {
      back: arms.back,
      body: [...standLegs(build, view), core(build, view, neck), head(view, headAt(name, 0)), ...arms.side],
      front: arms.front,
      shadow: feetShadow(build),
      breathe: f === 1,
    };
  };
  return bodySprite(name, 2, `Body, ${build}, idle ${view}: breathe (frame 1 = waist row removed, upper body 1 px down).`, [frame(0), frame(1)]);
}

function walk(build: Build, view: View): BodyOut {
  const name = bodyName(build, 'walk', view);
  const swings: ReadonlyArray<readonly [-1 | 0 | 1, -1 | 0 | 1]> = [
    [1, -1],
    [0, 0],
    [-1, 1],
    [0, 0],
  ];
  const frames = swings.map(([l, r], f): FrameSpec => {
    const neck = neckAt(name, f);
    const arms = sortArms([hangingArm(build, view, 'L', l, neck), hangingArm(build, view, 'R', r, neck)]);
    return {
      back: arms.back,
      body: [...walkLegs(build, view, f), core(build, view, neck), head(view, headAt(name, f)), ...arms.side],
      front: arms.front,
      shadow: feetShadow(build, f),
    };
  });
  return bodySprite(name, 8, `Body, ${build}, walk ${view}: contact, passing (+1 px), contact, passing.`, frames);
}

export const PEOPLE_BODIES_CORE: SpriteSet = {
  title: 'People: core bodies (idle, walk) x 3 builds',
  palette: PERSON_PALETTE,
  sprites: flatten(BUILDS.flatMap((b) => VIEWS.flatMap((v) => [idle(b, v), walk(b, v)]))),
};
