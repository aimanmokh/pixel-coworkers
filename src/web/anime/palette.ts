import { dim, glow, mix, rgb } from './pixels';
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
const BLUSH: Readonly<Record<AnimeSkin, number>> = { fair: rgb('f58478'), tan: rgb('e2785c'), brown: rgb('d4685c'), deep: rgb('c25c58') };
/** The cheek seen from behind, past the jaw. */
const CHEEK: Readonly<Record<AnimeSkin, number>> = { fair: rgb('f3a891'), tan: rgb('dd9068'), brown: rgb('9a5a44'), deep: rgb('75423a') };

/** Closed eyes on darker skin: a lighter face round them, a lit lid, and lips that still read. */
interface DarkFace {
  readonly light: number;
  readonly lid: number;
  readonly lip: Readonly<Record<AnimeSex, number>>;
}
const DARK_FACES: Readonly<Partial<Record<AnimeSkin, DarkFace>>> = {
  brown: { light: rgb('b67c55'), lid: rgb('d69a70'), lip: { m: rgb('4a1c18'), f: rgb('6e1f24') } },
  deep: { light: rgb('8a583d'), lid: rgb('b07a58'), lip: { m: rgb('2a0c10'), f: rgb('d0685e') } },
};
const SCALP_SHINE = rgb('ffe6c4');

/** What an expression is painted with. */
export interface MoodColours {
  /** Skin over a closed eye, and over an open one. */
  readonly closed: number;
  readonly open: number;
  /** The lid above a closed eye, on darker skin. */
  readonly lid: number | null;
  readonly lip: number;
}

export interface LookColours {
  readonly skin: Skin3;
  readonly lip: number;
  readonly blush: number;
  readonly cheek: number;
  readonly iris: number;
  readonly brow: number;
  readonly moods: MoodColours;
  /** Shine, base, shade, deep. */
  readonly hair: readonly [number, number, number, number];
  /** The same steps of a shaved head. */
  readonly scalp: readonly [number, number, number, number];
  /** A scarf's trim. */
  readonly trim: number | null;
  readonly cap: readonly [number, number, number, number];
  readonly headset: readonly [number, number];
  readonly clip: readonly [number, number, number] | null;
  readonly top: readonly [number, number, number];
  readonly bottoms: readonly [number, number, number];
  readonly shoes: readonly [number, number];
  readonly accent: number;
  readonly strap: number;
}

/** A cap's four colours and a headset's two from one accent, when a look names no others. */
const capOf = (accent: number): LookColours['cap'] => [glow(accent, 0.3), accent, dim(accent, 0.72), dim(accent, 0.52)];
const headsetOf = (accent: number): LookColours['headset'] => [glow(accent, 0.2), rgb('3a3444')];

const cache = new WeakMap<AnimeLook, LookColours>();

export function coloursOf(look: AnimeLook): LookColours {
  const hit = cache.get(look);
  if (hit) return hit;
  const { hairColours: h, top: t, bottoms: b } = look;
  const own = SKINS[look.skin];
  const lip = LIPS[look.sex][look.skin];
  const dark = DARK_FACES[look.skin];
  const accent = rgb(look.accent ?? 'd9604a');
  const { capColours: c, headsetColours: p, clip: k } = look;
  const made: LookColours = {
    skin: own,
    lip,
    moods: { closed: dark?.light ?? own[0], open: own[0], lid: dark?.lid ?? null, lip: dark?.lip[look.sex] ?? lip },
    scalp: [mix(own[0], SCALP_SHINE, 0.3), ...own],
    trim: look.trim === undefined ? null : rgb(look.trim),
    cap: c ? [rgb(c[0]), rgb(c[1]), rgb(c[2]), rgb(c[3])] : capOf(accent),
    headset: p ? [rgb(p[0]), rgb(p[1])] : headsetOf(accent),
    clip: k ? [rgb(k[0]), rgb(k[1]), rgb(k[2])] : null,
    blush: BLUSH[look.skin],
    cheek: CHEEK[look.skin],
    iris: rgb(look.iris),
    brow: look.skin === 'deep' ? rgb('0f090c') : INK,
    hair: [rgb(h[0]), rgb(h[1]), rgb(h[2]), rgb(h[3])],
    top: [rgb(t[0]), rgb(t[1]), rgb(t[2])],
    bottoms: [rgb(b[0]), rgb(b[1]), rgb(b[2])],
    shoes: [rgb(look.shoes[0]), rgb(look.shoes[1])],
    accent,
    strap: rgb(look.strap ?? '3f7fd0'),
  };
  cache.set(look, made);
  return made;
}
