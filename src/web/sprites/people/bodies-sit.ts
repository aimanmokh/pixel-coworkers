import type { SpriteSet } from '../format';
import { bodyName, headAt, neckAt } from './anchors';
import { bodySprite, flatten, type BodyOut, type FrameSpec } from './build';
import { at, BUILDS, chest, GEO, head, VIEWS, type Build, type Pt, type Rows, type Stamp, type View } from './kit';
import { PERSON_PALETTE } from './palette';
import { seat } from './seat';

/**
 * Seated bodies for all three builds: sit idle (2f) and sit type (2f, hands alternate 1 px), se and ne.
 * The chair is drawn by the game; the body sits with its hips on rows 32-33 (seat pixel row 32),
 * head top at row 13 (26 px seated height). Seated reactions never move the seat part.
 */

type ArmArt = { readonly L: Rows; readonly R: Rows };

/** se, hands resting on the lap: the near (L) forearm crosses the lap in front of the torso. */
export const SIT_SE: ArmArt = {
  L: ['OTTt...', 'OTTt...', 'OttO...', 'OYZO...', 'OYZYO..', '.OZYYO.', '..OSSsO', '...OOO.'],
  R: ['tTtO', 'tTtO', 'OttO', 'OYZO', 'OYZO', 'OYZO', 'OSsO', 'OSsO', '.OO.'],
};
/** ne, hands on the lap hidden by the body: arms hang and end at the hips. */
export const SIT_NE: ArmArt = {
  L: ['OTTt', 'OTTt', 'OttO', 'OYZO', 'OYZO', 'OYZO', 'OSsO', '.OOO'],
  R: ['tTtO', 'tTtO', 'OttO', 'OYZO', 'OYZO', 'OYZO', 'OSsO', 'OOO.'],
};

/** se typing: both forearms reach forward-right to a keyboard; [hand up, hand down]. */
export const TYPE_SE_L: readonly [Rows, Rows] = [
  ['OTTt.........', 'OTTt.........', 'OttOO........', 'OYZYYOO......', '.OZZYYYOO....', '..OOZZZYYSSO.', '....OOOOOssO.', '.........OO..'],
  ['OTTt.........', 'OTTt.........', 'OttOO........', 'OYZYYOO......', '.OZZYYYOO....', '..OOZZZYYYO..', '....OOOOOSSO.', '.........ssO.', '.........OO..'],
];
export const TYPE_SE_R: readonly [Rows, Rows] = [
  ['tTtO..', 'tTtO..', 'OttO..', 'OYZOO.', '.OZYYO', '..OSSO', '..OssO', '...OO.'],
  ['tTtO..', 'tTtO..', 'OttO..', 'OYZOO.', '.OZYYO', '..OYZO', '..OSSO', '..OssO', '...OO.'],
];
/** ne typing: the far forearm goes behind the body, the near hand peeks out at the right. */
export const TYPE_NE_L: readonly [Rows, Rows] = [
  ['OTTt', 'OTTt', 'OttO', 'OYZO', '.OO.'],
  ['OTTt', 'OTTt', 'OttO', 'OYZO', 'OYZO', '.OO.'],
];
export const TYPE_NE_R: readonly [Rows, Rows] = [
  ['tTtO..', 'tTtO..', 'OttOO.', 'OYZYSO', 'OZZZsO', '.OOOO.'],
  ['tTtO..', 'tTtO..', 'OttO..', 'OYZOO.', 'OZZYSO', '.OOZsO', '...OO.'],
];

const armL = (b: Build, [nx, ny]: Pt, rows: Rows): Stamp => at(rows, GEO[b].armL + nx - 12, ny + 2);
const armR = (b: Build, [nx, ny]: Pt, rows: Rows): Stamp => at(rows, GEO[b].armR + nx - 12, ny + 2);

function sitIdle(build: Build, view: View): BodyOut {
  const name = bodyName(build, 'sit', view);
  const art = view === 'se' ? SIT_SE : SIT_NE;
  const frames = [0, 1].map((f): FrameSpec => {
    const neck = neckAt(name, f);
    const l = armL(build, neck, art.L);
    const r = armR(build, neck, art.R);
    return {
      body: [seat(build, view), chest(build, view, neck), head(view, headAt(name, f)), ...(view === 'se' ? [r] : [l, r])],
      front: view === 'se' ? [l] : [],
    };
  });
  return bodySprite(name, 2, `Body, ${build}, seated idle ${view}: hands on the lap, breathe on frame 1 (upper body 1 px down).`, frames);
}

function sitType(build: Build, view: View): BodyOut {
  const name = bodyName(build, 'sit-type', view);
  const frames = [0, 1].map((f): FrameSpec => {
    const neck = neckAt(name, f);
    const other = (f + 1) % 2;
    if (view === 'se') {
      return {
        body: [seat(build, view), chest(build, view, neck), head(view, headAt(name, f)), armR(build, neck, TYPE_SE_R[other]!)],
        front: [armL(build, neck, TYPE_SE_L[f]!)],
      };
    }
    return {
      body: [seat(build, view), chest(build, view, neck), head(view, headAt(name, f)), armL(build, neck, TYPE_NE_L[f]!), armR(build, neck, TYPE_NE_R[other]!)],
    };
  });
  return bodySprite(name, 6, `Body, ${build}, seated typing ${view}: forearms forward to the keyboard, hands alternate 1 px.`, frames);
}

export const PEOPLE_BODIES_SIT: SpriteSet = {
  title: 'People: seated bodies (sit idle, sit type) x 3 builds',
  palette: PERSON_PALETTE,
  sprites: flatten(BUILDS.flatMap((b) => VIEWS.flatMap((v) => [sitIdle(b, v), sitType(b, v)]))),
};
