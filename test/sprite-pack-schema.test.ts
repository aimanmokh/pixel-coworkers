import { describe, expect, it } from 'vitest';
import { PACK_ANIM_IDS, isPackName, isSheetFile, packSheets, validateCharacters, validatePack } from '../src/core/sprite-pack';
import { ANIM_IDS } from '../src/web/sprites/people/anims';
import { fallbackChain, type WishAnim } from '../src/web/people/poses';
import { isConfigName, validateConfig } from '../src/core/configs';

const ANIM = { rows: { se: 0, ne: 1 }, frames: 4, fps: 6 };
const PACK = {
  name: 'Office Folk',
  license: 'Bought from an artist. Personal use only.',
  frameWidth: 32,
  frameHeight: 48,
  anchor: { x: 16, y: 46 },
  scale: 0.66,
  variants: [{ sheet: 'folk.png' }, { sheet: 'folk.png', rowOffset: 8 }],
  anims: { idle: ANIM, walk: { rows: { se: 2, ne: 3, sw: 4 }, frames: 8, fps: 10 } },
};

describe('pack and file names', () => {
  it('accepts lowercase names and rejects anything that could walk a path', () => {
    expect(isPackName('office-folk_2')).toBe(true);
    for (const bad of ['', '..', '.', '-x', '_x', 'A', 'a/b', 'a\\b', '%2e%2e', 'a.b', 'x'.repeat(65), 'c:', ' a', 'a\0'])
      expect(isPackName(bad), bad).toBe(false);
    expect(isPackName(42)).toBe(false);
  });

  it('only allows plain .png sheet names', () => {
    expect(isSheetFile('folk.png')).toBe(true);
    for (const bad of ['folk.PNG', 'pack.json', '../folk.png', 'folk.png.exe', '.png', 'a/b.png', 'folk.gif', 'folk'])
      expect(isSheetFile(bad), bad).toBe(false);
  });
});

describe('validatePack', () => {
  it('accepts a full pack and normalises defaults', () => {
    const def = validatePack(PACK)!;
    expect(def).not.toBeNull();
    expect(def.name).toBe('Office Folk');
    expect(def.variants).toEqual([
      { sheet: 'folk.png', rowOffset: 0, colOffset: 0 },
      { sheet: 'folk.png', rowOffset: 8, colOffset: 0 },
    ]);
    expect(def.anims.walk).toEqual({ sheet: null, rows: { se: 2, ne: 3, sw: 4 }, col: 0, frames: 8, fps: 10 });
    expect(packSheets(def)).toEqual(['folk.png']);
  });

  it('defaults to one variant when none are listed (sheet named per anim)', () => {
    const def = validatePack({ ...PACK, variants: undefined, anims: { idle: { ...ANIM, sheet: 'a.png' }, walk: { ...ANIM, sheet: 'b.png' } } })!;
    expect(def.variants).toEqual([{ sheet: null, rowOffset: 0, colOffset: 0 }]);
    expect(packSheets(def).sort()).toEqual(['a.png', 'b.png']);
  });

  it('requires idle and walk with SE and NE rows', () => {
    expect(validatePack({ ...PACK, anims: { idle: ANIM } })).toBeNull();
    expect(validatePack({ ...PACK, anims: { idle: { ...ANIM, rows: { se: 0 } }, walk: ANIM } })).toBeNull();
  });

  it('drops unknown or broken optional anims instead of failing the pack', () => {
    const def = validatePack({ ...PACK, anims: { ...PACK.anims, dance: ANIM, sit: { rows: 'x' }, 'sit-type': ANIM, __proto__: ANIM } })!;
    expect(Object.keys(def.anims).sort()).toEqual(['idle', 'sit-type', 'walk']);
  });

  it('drops an anim no variant can find a sheet for', () => {
    const def = validatePack({ ...PACK, variants: [{ rowOffset: 0 }], anims: { idle: { ...ANIM, sheet: 'a.png' }, walk: { ...ANIM, sheet: 'a.png' }, sit: ANIM } })!;
    expect(def.anims.sit).toBeUndefined();
  });

  it('refuses bad sheet names anywhere', () => {
    expect(validatePack({ ...PACK, variants: [{ sheet: '../../x.png' }] })).toBeNull();
    expect(validatePack({ ...PACK, variants: [{ sheet: 'C:/x.png' }] })).toBeNull();
  });

  it('clamps numbers into safe ranges and keeps the anchor inside the frame', () => {
    const def = validatePack({ ...PACK, frameWidth: 99999, frameHeight: 0.4, anchor: { x: -5, y: 1e9 }, scale: 100, anims: { idle: { ...ANIM, fps: 1000, frames: 9999 }, walk: ANIM } })!;
    expect(def.frameWidth).toBe(512);
    expect(def.frameHeight).toBe(1);
    expect(def.anchor).toEqual({ x: 0, y: 0 });
    expect(def.scale).toBe(8);
    expect(def.anims.idle!.fps).toBe(60);
    expect(def.anims.idle!.frames).toBe(64);
  });

  it('rejects non-numbers, non-objects and missing fields', () => {
    expect(validatePack(null)).toBeNull();
    expect(validatePack([])).toBeNull();
    expect(validatePack({ ...PACK, frameWidth: 'big' })).toBeNull();
    expect(validatePack({ ...PACK, frameWidth: Number.NaN })).toBeNull();
    expect(validatePack({ ...PACK, anchor: null })).toBeNull();
    expect(validatePack({ ...PACK, name: 42 })).toBeNull();
    expect(validatePack({ ...PACK, variants: Array.from({ length: 65 }, () => ({ sheet: 'a.png' })) })).toBeNull();
  });

  it('strips control characters and caps the text it will show', () => {
    const def = validatePack({ ...PACK, name: 'Folk\u0000\u001b[31m', license: 'x'.repeat(5000) })!;
    expect(def.name).toBe('Folk[31m');
    expect(def.license.length).toBe(500);
    expect(validatePack({ ...PACK, name: '\u0000' })).toBeNull();
  });

  it('allows no scale hint (the loader works one out)', () => {
    expect(validatePack({ ...PACK, scale: undefined })!.scale).toBeNull();
  });
});

describe('anim ids', () => {
  it('knows every animation Bullpen can ask for', () => {
    const wish: WishAnim[] = ['sit-read', 'sit-phone', 'sit-drink', 'sit-think', 'sit-facepalm', 'sit-point', 'hang-coat'];
    expect([...PACK_ANIM_IDS].sort()).toEqual([...ANIM_IDS, ...wish].sort());
    for (const a of PACK_ANIM_IDS) expect(fallbackChain(a).at(-1)).toBe('idle');
  });
});

describe('characters config', () => {
  it('is a saved config document with a strict validator', () => {
    expect(isConfigName('characters')).toBe(true);
    expect(validateConfig('characters', { version: 1, pack: 'office-folk' })).toEqual({ version: 1, pack: 'office-folk' });
    expect(validateCharacters({ version: 1, pack: null })).toEqual({ version: 1, pack: null });
    expect(validateCharacters({ version: 1, pack: null, scale: 50 })).toEqual({ version: 1, pack: null, scale: 4 });
    expect(validateCharacters({ version: 1, pack: '../evil' })).toBeNull();
    expect(validateCharacters({ version: 2, pack: null })).toBeNull();
    expect(validateCharacters({ version: 1, pack: null, scale: 'x' })).toBeNull();
    expect(validateCharacters('x')).toBeNull();
  });
});
