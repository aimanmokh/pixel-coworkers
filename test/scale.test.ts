import { describe, expect, it } from 'vitest';
import { PIECE_KINDS, PIECES } from '../src/core/pieces';
import { measureSprite } from '../src/web/scale-measure';
import { SCALE_SPEC } from '../src/web/scale-spec';

/** Kinds whose palette sprite is not one picture of the whole default footprint. */
const SEGMENTED = new Set(['cabinet', 'whiteboard', 'pod']);

describe('scale (docs/POLISH.md, "Scale": 1 tile = 0.5 m across, 20 px per metre up)', () => {
  it.each(SCALE_SPEC.map((s) => [s.sprite, s] as const))('%s stands at its real height', (_name, spec) => {
    const m = measureSprite(spec.sprite, spec.w, spec.h, spec.shape);
    expect(m, `${spec.sprite} is missing`).not.toBeNull();
    expect(Math.abs(m!.height - spec.px), `${spec.what}: ${m!.height} px, spec ${spec.px}`).toBeLessThanOrEqual(spec.tolerance);
  });

  it.each(SCALE_SPEC.filter((s) => s.h > 0).map((s) => [s.sprite, s] as const))('%s sits on its footprint', (_name, spec) => {
    const m = measureSprite(spec.sprite, spec.w, spec.h, spec.shape)!;
    expect(m.anchorOk, 'anchor x = h * 16, on the north corner').toBe(true);
    expect(m.overhang, 'no pixel outside the footprint columns').toBeLessThanOrEqual(2);
  });

  it.each(PIECE_KINDS.filter((k) => !SEGMENTED.has(k)).map((k) => [k] as const))('the %s sprite matches its PIECES footprint', (kind) => {
    const spec = PIECES[kind];
    const [w, h] = spec.sizes[0]!;
    const m = measureSprite(spec.sprite, w, h, 'box');
    expect(m, `${spec.sprite} is missing`).not.toBeNull();
    expect(m!.anchorOk).toBe(true);
    expect(m!.overhang).toBeLessThanOrEqual(2);
  });
});
