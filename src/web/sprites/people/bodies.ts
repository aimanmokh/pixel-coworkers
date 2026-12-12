/**
 * Body sprites for every build, animation and view, assembled from the frame specs: far arm and
 * hidden props behind, legs, torso, near arm and front props, then the bald head. A `-front`
 * sprite repeats the pixels that must stay on top of the torso layers (or of the face, for poses
 * whose ANIMS entry says frontZ 'face'): the near arm in se and the props it holds.
 */
import type { Sprite, SpriteSet } from '../format';
import { ANIM_IDS, ANIMS, type AnimId } from './anims';
import { ARMS, armStamp, handAt, type Side } from './arms';
import { at, BUILDS, FEET, GEO, HEAD_ART, paint, VIEWS, withShadow, type Build, type Pt, type Stamp, type View } from './kit';
import { legs, seatedLegs } from './legs';
import { PERSON_PALETTE } from './palette';
import { propStamp } from './props';
import { specsFor, type FrameSpec } from './specs';

/** Torso: rows neck-1 .. neck+6 (shoulder line hidden under the chin, 5 rows of top, 2 of trousers). */
function torsoRows(b: Build): string[] {
  const n = GEO[b].outR - GEO[b].outL - 1;
  const top = (k: string, edge: string): string => `O${k.repeat(n - 1)}${edge}O`;
  return [`.${'O'.repeat(n)}.`, top('T', 't'), top('T', 't'), top('T', 't'), top('T', 't'), `O${'t'.repeat(n)}O`, top('P', 'p'), top('P', 'p')];
}

const torso = (b: Build, [nx, ny]: Pt): Stamp => at(torsoRows(b), GEO[b].outL + nx - 12, ny - 1);

interface Layers {
  readonly behind: Stamp[];
  readonly front: Stamp[];
  /** Front pixels that belong in the -front layer. */
  readonly overlay: Stamp[];
}

function arms(b: Build, view: View, s: FrameSpec): Layers {
  const nearSide: Side = view === 'se' ? 'L' : 'R';
  const farSide: Side = view === 'se' ? 'R' : 'L';
  const nearArm = armStamp(b, nearSide, s.neck, ARMS[s.near]);
  const farArm = armStamp(b, farSide, s.neck, ARMS[s.far]);
  const nearInFront = view === 'se' || s.nearFront === true;
  const props = (s.props ?? []).map((p) => {
    const side = p.hand === 'near' ? nearSide : farSide;
    const stamp = propStamp(p.name, handAt(b, side, s.neck, ARMS[p.hand === 'near' ? s.near : s.far]));
    return { stamp, front: (p.front ?? true) && view === 'se' && p.hand === 'near' };
  });
  const frontProps = props.filter((p) => p.front).map((p) => p.stamp);
  const backProps = props.filter((p) => !p.front).map((p) => p.stamp);
  const overlay = nearInFront && !s.headDown ? [nearArm, ...frontProps] : frontProps;
  return {
    behind: [farArm, ...(nearInFront ? [] : [nearArm]), ...backProps],
    front: nearInFront ? [nearArm, ...frontProps] : frontProps,
    overlay,
  };
}

/** Front pixels never cover the head unless the pose puts the hand over the face (frontZ 'face'). */
function clipHead(rows: string[], head: Stamp): string[] {
  const covered = paint([head]);
  return rows.map((r, y) => [...r].map((ch, x) => (covered[y]![x] !== '.' ? '.' : ch)).join(''));
}

function frameRows(b: Build, view: View, s: FrameSpec, frontZ: 'torso' | 'face'): { body: string[]; front: string[] } {
  const torsoBottom = s.neck[1] + 6;
  const lower = s.seated ? seatedLegs(b, view, s.hip[1], torsoBottom) : legs(b, view, s.hip[1], torsoBottom, s.feet?.[0], s.feet?.[1]);
  const a = arms(b, view, s);
  const head = at(HEAD_ART[view], s.head[0], s.head[1]);
  // a head bowed over the arms (asleep) goes on top of them; otherwise the head covers the shoulders
  const rows = paint([...a.behind, lower, torso(b, s.neck), ...a.front, head]);
  const front = paint(a.overlay);
  return { body: withShadow(rows, 6, 17), front: frontZ === 'face' ? front : clipHead(front, head) };
}

export const bodyName = (b: Build, anim: AnimId, view: View): string => `person-${b}-${anim}-${view}`;

export interface BodyArt {
  readonly name: string;
  readonly specs: readonly FrameSpec[];
  readonly sprites: readonly Sprite[];
}

function bodyArt(b: Build, anim: AnimId, view: View): BodyArt {
  const name = bodyName(b, anim, view);
  const specs = specsFor(anim, view);
  const meta = ANIMS[anim];
  if (specs.length !== meta.frames) throw new Error(`${name}: ${specs.length} specs for ${meta.frames} frames`);
  const made = specs.map((s) => frameRows(b, view, s, meta.frontZ));
  const fps = meta.frames > 1 ? meta.fps : undefined;
  const body: Sprite = { name, anchor: FEET, fps, frames: made.map((m) => m.body), note: `Chibi ${b} ${anim} (${view}), 24x32, anchor (12, 31) = floor between the feet.` };
  const hasFront = made.some((m) => m.front.some((r) => /[^.]/.test(r)));
  const front: Sprite | undefined = hasFront
    ? { name: `${name}-front`, anchor: FEET, fps, frames: made.map((m) => m.front), note: `Pixels of ${name} that stay in front of the torso layers (or the face, frontZ ${meta.frontZ}).` }
    : undefined;
  return { name, specs, sprites: front ? [body, front] : [body] };
}

export const BODY_ART: readonly BodyArt[] = ANIM_IDS.flatMap((anim) => BUILDS.flatMap((b) => VIEWS.map((v) => bodyArt(b, anim, v))));

export const PEOPLE_BODIES: SpriteSet = {
  title: 'People: chibi bodies (every build, animation and view)',
  palette: PERSON_PALETTE,
  sprites: BODY_ART.flatMap((a) => a.sprites),
};
