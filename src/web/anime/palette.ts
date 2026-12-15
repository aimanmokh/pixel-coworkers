import { rgb } from './pixels';
import type { AnimeLook, AnimeSex, AnimeSkin } from './types';

/** The fixed colours of the anime people, and a look's own colours packed ready to paint. */

export const INK = rgb('1a1418');
export const MOUTH = rgb('3a1216');
export const TONGUE = rgb('d9606a');
export const WHITE = rgb('ffffff');
export const TEAR = rgb('a8e0ff');
export const TEAR_LOW = rgb('5fb0ee');
export const OUTLINE = rgb('2b2233');

type Skin3 = readonly [light: number, mid: number, dark: number];
const skin = (a: string, b: string, c: string): Skin3 => [rgb(a), rgb(b), rgb(c)];

const SKINS: Readonly<Record<AnimeSkin, Skin3>> = {
  fair: skin('ffdcc0', 'efb695', 'c98a6b'),
  tan: skin('e9b183', 'cf8f62', 'a0653f'),
  brown: skin('a86f4a', '8a5536', '643a24'),
  deep: skin('7a4c34', '613826', '452619'),
};
const LIPS: Readonly<Record<AnimeSex, Readonly<Record<AnimeSkin, number>>>> = {
  f: { fair: rgb('c9605a'), tan: rgb('b5523f'), brown: rgb('7d2f2c'), deep: rgb('a14a44') },
  m: { fair: rgb('cf8a70'), tan: rgb('ad6a47'), brown: rgb('6b3826'), deep: rgb('4b241c') },
};
const BLUSH: Readonly<Record<AnimeSkin, number>> = { fair: rgb('f79a8e'), tan: rgb('e08468'), brown: rgb('c46a58'), deep: rgb('a8564c') };
/** The cheek seen from behind, past the jaw. */
const CHEEK: Readonly<Record<AnimeSkin, number>> = { fair: rgb('f3a891'), tan: rgb('dd9068'), brown: rgb('9a5a44'), deep: rgb('75423a') };

export interface LookColours {
  readonly skin: Skin3;
  readonly lip: number;
  readonly blush: number;
  readonly cheek: number;
  readonly iris: number;
  readonly brow: number;
  /** Shine, base, shade, deep. */
  readonly hair: readonly [number, number, number, number];
  readonly top: readonly [number, number, number];
  readonly bottoms: readonly [number, number, number];
  readonly shoes: readonly [number, number];
  readonly accent: number;
  readonly strap: number;
}

const cache = new WeakMap<AnimeLook, LookColours>();

export function coloursOf(look: AnimeLook): LookColours {
  const hit = cache.get(look);
  if (hit) return hit;
  const { hairColours: h, top: t, bottoms: b } = look;
  const made: LookColours = {
    skin: SKINS[look.skin],
    lip: LIPS[look.sex][look.skin],
    blush: BLUSH[look.skin],
    cheek: CHEEK[look.skin],
    iris: rgb(look.iris),
    brow: look.skin === 'deep' ? rgb('0f090c') : INK,
    hair: [rgb(h[0]), rgb(h[1]), rgb(h[2]), rgb(h[3])],
    top: [rgb(t[0]), rgb(t[1]), rgb(t[2])],
    bottoms: [rgb(b[0]), rgb(b[1]), rgb(b[2])],
    shoes: [rgb(look.shoes[0]), rgb(look.shoes[1])],
    accent: rgb(look.accent ?? 'd9604a'),
    strap: rgb(look.strap ?? '3f7fd0'),
  };
  cache.set(look, made);
  return made;
}
