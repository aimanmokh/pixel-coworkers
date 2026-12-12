import { headAt, neckAt } from './anchors';
import { hangingArm, sortArms } from './arms';
import type { FrameSpec } from './build';
import { SIT_NE, SIT_SE } from './bodies-sit';
import { at, chest, core, GEO, head, type Pt, type Stamp, type View } from './kit';
import { feetShadow, standLegs } from './legs';
import { seat } from './seat';

/**
 * Frame assembly for the average-build poses. A pose frame is the standard body (legs or seat, torso
 * core at NECK, head at HEAD from anchors.ts) plus parts with a depth:
 *  - back:  drawn before the torso and head (far arm behind the head, box held behind in ne)
 *  - side:  drawn after torso and head, beside them
 *  - front: in front of the torso; also exported in the `-front` layer
 */
export type Z = 'back' | 'side' | 'front';
export interface Part {
  readonly s: Stamp;
  readonly z: Z;
}
export const back = (s: Stamp): Part => ({ s, z: 'back' });
export const side = (s: Stamp): Part => ({ s, z: 'side' });
export const front = (s: Stamp): Part => ({ s, z: 'front' });

export interface PoseOpts {
  /** Which arms hang at the sides (default: both). */
  readonly hang?: '' | 'L' | 'R' | 'LR';
  /** Forearm swing of the hanging arms. */
  readonly swing?: readonly [-1 | 0 | 1, -1 | 0 | 1];
  /** Replace the standing legs. */
  readonly legs?: readonly Stamp[];
  /** Seated (seat part + chest instead of legs + full core). */
  readonly seated?: boolean;
  readonly shadow?: readonly [number, number];
  /** Draw the head before `side` parts but after `back` (default) or skip it (never used). */
  readonly breathe?: boolean;
}

const AVG = 'average' as const;

export function poseFrame(name: string, f: number, view: View, parts: readonly Part[], o: PoseOpts = {}): FrameSpec {
  const neck: Pt = neckAt(name, f);
  const hang = o.hang ?? 'LR';
  const [sl, sr] = o.swing ?? [0, 0];
  const arms = o.seated
    ? seatedArms(view, hang, neck)
    : sortArms([
        ...(hang.includes('L') ? [hangingArm(AVG, view, 'L', sl, neck)] : []),
        ...(hang.includes('R') ? [hangingArm(AVG, view, 'R', sr, neck)] : []),
      ]);
  const pick = (z: Z): Stamp[] => parts.filter((p) => p.z === z).map((p) => p.s);
  const lower = o.seated ? [seat(AVG, view)] : (o.legs ?? standLegs(AVG, view));
  const torso = o.seated ? chest(AVG, view, neck) : core(AVG, view, neck);
  return {
    back: [...arms.back, ...pick('back')],
    body: [...lower, torso, head(view, headAt(name, f)), ...arms.side, ...pick('side')],
    front: [...arms.front, ...pick('front')],
    shadow: o.seated ? undefined : (o.shadow ?? feetShadow(AVG)),
    breathe: o.breathe,
  };
}

/** Seated resting arms (hands on the lap) from bodies-sit. */
function seatedArms(view: View, hang: string, [nx, ny]: Pt): { back: Stamp[]; side: Stamp[]; front: Stamp[] } {
  const art = view === 'se' ? SIT_SE : SIT_NE;
  const l = hang.includes('L') ? at(art.L, GEO.average.armL + nx - 12, ny + 2) : undefined;
  const r = hang.includes('R') ? at(art.R, GEO.average.armR + nx - 12, ny + 2) : undefined;
  const list = (s: Stamp | undefined): Stamp[] => (s ? [s] : []);
  return view === 'se' ? { back: [], side: list(r), front: list(l) } : { back: [], side: [...list(l), ...list(r)], front: [] };
}

/** Name of an average-build pose sprite. */
export const avg = (anim: string, view: View): string => `person-average-${anim}-${view}`;
