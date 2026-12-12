import { SPRITES } from './sprites/index';

/**
 * Measures a floor sprite against its footprint: how tall it stands above the floor, whether its
 * anchor sits on the footprint's north corner (ART_STYLE section 2) and whether any pixel hangs
 * outside the footprint's columns. Used by the scale test and scripts/scale-audit.ts.
 */

export type Shape = 'box' | 'round';

export interface Measure {
  /** Pixels from the floor to the top of the sprite. */
  readonly height: number;
  /** Anchor at (h * 16, row of the north corner). */
  readonly anchorOk: boolean;
  /** Most pixels any opaque pixel lies left or right of the footprint's columns. */
  readonly overhang: number;
}

const SEE_THROUGH = new Set(['.', '*']);

/** Height above the floor: from the north corner for boxes, from the footprint centre for round things (pots, poles, people). */
export function measureSprite(name: string, w: number, h: number, shape: Shape): Measure | null {
  const sprite = SPRITES.get(name);
  const frame = sprite?.frames[0];
  if (!sprite || !frame) return null;
  const [ax, ay] = sprite.anchor;
  let top = Infinity;
  let overhang = 0;
  frame.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (SEE_THROUGH.has(row[x]!)) continue;
      top = Math.min(top, y);
      const rel = x - ax;
      overhang = Math.max(overhang, -Math.round(h * 16) - rel, rel - (Math.round(w * 16) - 1));
    }
  });
  if (top === Infinity) return null;
  const base = shape === 'round' ? ay + (w + h) * 4 : ay;
  return { height: base - top, anchorOk: ax === Math.round(h * 16), overhang: Math.max(0, overhang) };
}
