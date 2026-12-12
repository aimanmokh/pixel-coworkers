import type { Sprite } from '../format';
import { breathe, Canvas, type Rows, type Stamp } from './kit';

/**
 * Turns per-frame part lists into a body sprite plus its optional `-front` layer.
 *
 * The `-front` layer holds every arm, hand and prop pixel that lies IN FRONT of the torso (crossing
 * the chest, the lap or the face). The body sprite already contains those pixels, so a body drawn
 * alone is complete; the composer redraws the front layer after the outfit / torso accessories
 * (or after the head layers, see ANIMS[...].frontZ in anchors.ts) so a collar, lanyard, tie or
 * hoodie pocket never paints over a hand.
 */
export interface FrameSpec {
  /** Drawn first: anything behind the torso (far arm reaching behind, a box held behind). */
  readonly back?: readonly (Stamp | undefined)[];
  /** Legs, torso core, head, arms at the sides. */
  readonly body: readonly (Stamp | undefined)[];
  /** In front of the torso; also exported as the `-front` layer. */
  readonly front?: readonly (Stamp | undefined)[];
  /** Ground shadow span [x0, x1] on row 39. */
  readonly shadow?: readonly [number, number];
  /** Apply the breathe row operation to this frame (idle frame 1). */
  readonly breathe?: boolean;
}

export interface BodyOut {
  readonly body: Sprite;
  readonly front?: Sprite;
}

export function bodySprite(name: string, fps: number, note: string, frames: readonly FrameSpec[]): BodyOut {
  const post = (f: FrameSpec, rows: Rows): Rows => (f.breathe ? breathe(rows) : rows);
  const bodyFrames = frames.map((f) => {
    const c = new Canvas();
    c.drawAll(f.back ?? []).drawAll(f.body).drawAll(f.front ?? []);
    if (f.shadow) c.shadow(f.shadow[0], f.shadow[1]);
    return post(f, c.rows());
  });
  const frontFrames = frames.map((f) => post(f, new Canvas().drawAll(f.front ?? []).rows()));
  const hasFront = frontFrames.some((rows) => rows.some((r) => /[^.]/.test(r)));
  const anchor = [12, 39] as const;
  return {
    body: { name, anchor, fps: frames.length > 1 ? fps : undefined, note, frames: bodyFrames },
    front: hasFront
      ? { name: `${name}-front`, anchor, fps: frames.length > 1 ? fps : undefined, note: `In-front-of-torso pixels of ${name} (draw after the torso layers).`, frames: frontFrames }
      : undefined,
  };
}

export const flatten = (outs: readonly BodyOut[]): Sprite[] => outs.flatMap((o) => (o.front ? [o.body, o.front] : [o.body]));
