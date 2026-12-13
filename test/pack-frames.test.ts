import { describe, expect, it } from 'vitest';
import { validatePack, type SpritePackDef } from '../src/core/sprite-pack';
import { fitAnims, frameIndex, packAnimFor, packFrame, packHeadLift, packScale, variantIndex } from '../src/web/people/pack-frames';
import type { Pose } from '../src/web/person';

const DEF = validatePack({
  name: 'Test',
  license: 'test',
  frameWidth: 16,
  frameHeight: 64,
  anchor: { x: 8, y: 62 },
  variants: [{ sheet: 'a.png' }, { sheet: 'a.png', rowOffset: 10, colOffset: 2 }, { sheet: 'b.png' }],
  anims: {
    idle: { rows: { se: 0, ne: 1 }, frames: 2, fps: 4 },
    walk: { rows: { se: 2, ne: 3, sw: 4 }, frames: 4, fps: 8, col: 1 },
    sit: { rows: { se: 5, ne: 6 }, frames: 1 },
  },
}) as SpritePackDef;

const POSE: Pose = { dir: 'right', step: 0, seated: false, arms: 'down', frame: 0, headDown: false, lift: 0, blink: false };

describe('packAnimFor', () => {
  it('uses the anim when the pack has it', () => {
    expect(packAnimFor(DEF, 'walk')).toBe('walk');
    expect(packAnimFor(DEF, 'sit')).toBe('sit');
  });

  it('follows Pixel Coworkers’ fallback chain, ending in the pack’s idle', () => {
    expect(packAnimFor(DEF, 'sit-type')).toBe('sit');
    expect(packAnimFor(DEF, 'carry-box')).toBe('walk');
    expect(packAnimFor(DEF, 'wave')).toBe('idle');
  });
});

describe('packFrame', () => {
  it('slices the frame for the anim, direction, variant and frame', () => {
    expect(packFrame(DEF, 0, 'idle', 'right', 1)).toEqual({ sheet: 'a.png', sx: 16, sy: 0, w: 16, h: 64, flip: false });
    expect(packFrame(DEF, 0, 'idle', 'up', 0)).toEqual({ sheet: 'a.png', sx: 0, sy: 64, w: 16, h: 64, flip: false });
    expect(packFrame(DEF, 1, 'walk', 'right', 2)).toEqual({ sheet: 'a.png', sx: (1 + 2 + 2) * 16, sy: (2 + 10) * 64, w: 16, h: 64, flip: false });
    expect(packFrame(DEF, 2, 'idle', 'right', 0).sheet).toBe('b.png');
  });

  it('mirrors SE and NE when SW and NW are not drawn', () => {
    expect(packFrame(DEF, 0, 'idle', 'down', 0)).toMatchObject({ sy: 0, flip: true });
    expect(packFrame(DEF, 0, 'idle', 'left', 0)).toMatchObject({ sy: 64, flip: true });
  });

  it('uses a drawn SW row instead of mirroring', () => {
    expect(packFrame(DEF, 0, 'walk', 'down', 0)).toMatchObject({ sy: 4 * 64, flip: false });
  });

  it('wraps frame numbers and variant numbers', () => {
    expect(packFrame(DEF, 0, 'idle', 'right', 5).sx).toBe(16);
    expect(packFrame(DEF, 3, 'idle', 'right', 0).sheet).toBe('a.png');
  });
});

describe('variantIndex', () => {
  it('is stable per session and spreads sessions across variants', () => {
    expect(variantIndex(DEF, 'abc')).toBe(variantIndex(DEF, 'abc'));
    const seen = new Set(Array.from({ length: 60 }, (_, i) => variantIndex(DEF, `s-${i}`)));
    expect([...seen].sort()).toEqual([0, 1, 2]);
  });
});

describe('frameIndex', () => {
  it('follows the step when walking, holds still standing on a walk, and loops otherwise', () => {
    expect(frameIndex({ ...POSE, moving: true, step: 6 }, 'walk', DEF.anims.walk, () => 99)).toBe(2);
    expect(frameIndex(POSE, 'walk', DEF.anims.walk, () => 99)).toBe(0);
    expect(frameIndex(POSE, 'idle', DEF.anims.idle, () => 5)).toBe(1);
    expect(frameIndex(POSE, 'sit', DEF.anims.sit!, () => 5)).toBe(0);
  });
});

describe('scale and head height', () => {
  it('fits the built-in 32 px people by default and honours the hint and the override', () => {
    expect(packScale(DEF)).toBe(0.5);
    expect(packScale({ ...DEF, scale: 2 })).toBe(2);
    expect(packScale({ ...DEF, scale: 2 }, 0.75)).toBe(0.75);
  });

  it('puts bubbles just above the scaled frame', () => {
    expect(packHeadLift(DEF, 0.5)).toBe(30);
    expect(packHeadLift({ ...DEF, anchor: { x: 8, y: 31 } }, 1)).toBe(30);
    expect(packHeadLift(DEF, 1)).toBe(61);
  });
});

describe('fitAnims', () => {
  const sizes = new Map([
    ['a.png', { w: 16 * 8, h: 64 * 17 }],
    ['b.png', { w: 16 * 8, h: 64 * 7 }],
  ]);

  it('keeps anims whose frames fit every variant’s sheet', () => {
    expect(Object.keys(fitAnims(DEF, sizes)!.anims).sort()).toEqual(['idle', 'sit', 'walk']);
  });

  it('drops an optional anim that runs off a sheet', () => {
    const small = new Map([...sizes, ['a.png', { w: 16 * 8, h: 64 * 16 }]]);
    expect(fitAnims(DEF, small)!.anims.sit).toBeUndefined();
  });

  it('fails the pack when idle or walk does not fit or a sheet is missing', () => {
    expect(fitAnims(DEF, new Map([['a.png', { w: 16, h: 64 }], ['b.png', { w: 16, h: 64 }]]))).toBeNull();
    expect(fitAnims(DEF, new Map([['a.png', sizes.get('a.png')!]]))).toBeNull();
  });
});
